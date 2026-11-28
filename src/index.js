"use strict"

import "./styles/styles.scss"
import vs from "./glsl/vert.glsl"
import fs from "./glsl/frag.glsl"
import blends from "./glsl/blend.glsl"
import draws from "./glsl/draw.glsl"
import { dpr } from "./utils"
import { getGPUTier } from "detect-gpu"
import * as twgl from "twgl.js"

// Costanti
const FRAME_RATE = 60
const FRAME_INTERVAL = 1000 / FRAME_RATE
// I timestamp di requestAnimationFrame oscillano attorno all'intervallo
const FRAME_TOLERANCE = 1
const DEFAULT_PERSISTENCE = 0.7
const WEAK_GPU_RENDER_SCALE = 0.75
const FPS_SAMPLE_MS = 1000

// Configurazione WebGL
const webglConfig = {
  // MSAA inutile: si disegna solo un triangolo a schermo intero
  context: { depth: false, antialias: false },
  texture: {
    src: "/hex.jpg",
    level: false,
    wrap: undefined, // Sarà impostato durante l'inizializzazione
    minMag: undefined // Sarà impostato durante l'inizializzazione
  }
}

class WebGLDemo {
  constructor() {
    this.canvas = document.querySelector("#canvas")
    this.log = document.querySelector("#log")
    this.cover = document.querySelector(".cover")
    this.lastFrameTime = 0
    this.fps = null
    this.fpsStart = null
    this.fpsFrames = 0

    // Binding dei metodi
    this.render = this.render.bind(this)
    this.run = this.run.bind(this)
  }

  initialize() {
    try {
      this.initializeWebGL()
      this.animateCover()
      this.updateDebugInfo()
      // Il tempo passato in background non va contato negli fps
      document.addEventListener("visibilitychange", () => { this.fpsStart = null })
      this.run()
      this.detectGPU()
    } catch (err) {
      console.error("Initialization failed:", err)
      throw err
    }
  }

  // I benchmark arrivano dalla rete: il render parte subito, il tier si applica quando c'è
  async detectGPU() {
    try {
      this.gpu = await getGPUTier()
      this.updateDebugInfo()
    } catch (err) {
      console.warn("GPU detection failed:", err)
    }
  }

  // 1 finché il tier non è noto
  get pixelRatio() {
    return this.gpu?.tier > 1 ? dpr : 1
  }

  // Scala dei framebuffer: ridotta solo per GPU riconosciute e deboli.
  // Una GPU sconosciuta (tier 1, tipo FALLBACK) resta a piena risoluzione.
  get renderScale() {
    const { type, tier } = this.gpu ?? {}
    const recognized = type === "BENCHMARK" || type === "BLOCKLISTED"
    return recognized && tier <= 1 ? WEAK_GPU_RENDER_SCALE : 1
  }

  initializeWebGL() {
    this.gl = twgl.getContext(this.canvas, webglConfig.context)

    // Configurazione texture
    webglConfig.texture.minMag = this.gl.LINEAR
    webglConfig.texture.wrap = this.gl.REPEAT
    this.texture = twgl.createTexture(this.gl, webglConfig.texture)

    // Creazione framebuffers: solo colore, il default di twgl aggiunge un depth-stencil
    this.attachments = [{ minMag: this.gl.LINEAR }]
    this.framebuffers = {
      fb0: twgl.createFramebufferInfo(this.gl, this.attachments),
      fb1: twgl.createFramebufferInfo(this.gl, this.attachments),
      fb2: twgl.createFramebufferInfo(this.gl, this.attachments)
    }

    // Creazione programmi shader
    this.programs = {
      main: twgl.createProgramInfo(this.gl, [vs, fs]),
      blend: twgl.createProgramInfo(this.gl, [vs, blends]),
      draw: twgl.createProgramInfo(this.gl, [vs, draws])
    }

    // Buffer per la geometria
    this.positionBuffer = twgl.createBufferInfoFromArrays(this.gl, {
      position: {
        data: [-1, -1, -1, 3, 3, -1],
        numComponents: 2
      }
    })
  }

  animateCover() {
    this.cover.classList.add("is-fading")
  }

  run(timestamp = 0) {
    requestAnimationFrame(this.run)
    
    const elapsed = timestamp - this.lastFrameTime
    if (elapsed >= FRAME_INTERVAL - FRAME_TOLERANCE) {
      // Avanza di un intervallo alla volta, senza accumulare più di un frame di ritardo
      this.lastFrameTime = Math.max(this.lastFrameTime + FRAME_INTERVAL, timestamp - FRAME_INTERVAL)
      this.render(timestamp / 1000)
      this.measureFps(timestamp)
    }
  }

  // Frame realmente disegnati, mediati su FPS_SAMPLE_MS
  measureFps(timestamp) {
    if (this.fpsStart === null) {
      this.fpsStart = timestamp
      this.fpsFrames = 0
      return
    }

    this.fpsFrames++
    const elapsed = timestamp - this.fpsStart
    if (elapsed >= FPS_SAMPLE_MS) {
      this.fps = Math.round(this.fpsFrames * 1000 / elapsed)
      this.fpsStart = timestamp
      this.fpsFrames = 0
      this.updateDebugInfo()
    }
  }

  render(time) {
    const { canvasSize, renderSize } = this.resize()
    this.setupGLState()

    // Render nuovo frame
    this.renderNewFrame(time, renderSize)

    // Blend con frame precedente
    this.blendFrames(time, renderSize)

    // Render finale, ingrandito alla dimensione del canvas
    this.renderFinalFrame(time, canvasSize)
    
    // Swap framebuffers
    this.swapFramebuffers()
  }

  setupGLState() {
    const { gl } = this
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.DEPTH_TEST)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  }

  renderNewFrame(time, resolution) {
    const { gl, programs, positionBuffer, texture } = this
    
    gl.useProgram(programs.main.program)
    twgl.setBuffersAndAttributes(gl, programs.main, positionBuffer)
    twgl.setUniforms(programs.main, {
      uTime: time,
      uPatternTexture: texture,
      uResolution: resolution
    })
    twgl.bindFramebufferInfo(gl, this.framebuffers.fb0)
    twgl.drawBufferInfo(gl, positionBuffer)
  }

  blendFrames(time, resolution) {
    const { gl, programs, positionBuffer, framebuffers } = this
    
    gl.useProgram(programs.blend.program)
    twgl.setBuffersAndAttributes(gl, programs.blend, positionBuffer)
    twgl.setUniforms(programs.blend, {
      uTime: time,
      uResolution: resolution,
      uPersistence: DEFAULT_PERSISTENCE,
      newTexture: framebuffers.fb0.attachments[0],
      oldTexture: framebuffers.fb1.attachments[0]
    })
    twgl.bindFramebufferInfo(gl, framebuffers.fb2)
    twgl.drawBufferInfo(gl, positionBuffer)
  }

  renderFinalFrame(time, resolution) {
    const { gl, programs, positionBuffer, framebuffers } = this
    
    gl.useProgram(programs.draw.program)
    twgl.setBuffersAndAttributes(gl, programs.draw, positionBuffer)
    twgl.setUniforms(programs.draw, {
      uTime: time,
      uResolution: resolution,
      uTexture: framebuffers.fb2.attachments[0]
    })
    twgl.bindFramebufferInfo(gl, null)
    twgl.drawBufferInfo(gl, positionBuffer)
  }

  swapFramebuffers() {
    const temp = this.framebuffers.fb1
    this.framebuffers.fb1 = this.framebuffers.fb2
    this.framebuffers.fb2 = temp
  }

  resize() {
    twgl.resizeCanvasToDisplaySize(this.canvas, this.pixelRatio)
    const { width, height } = this.canvas

    const renderWidth = Math.max(1, Math.floor(width * this.renderScale))
    const renderHeight = Math.max(1, Math.floor(height * this.renderScale))

    // La scala può cambiare anche a canvas invariato, quando arriva il tier
    const { fb0 } = this.framebuffers
    if (fb0.width !== renderWidth || fb0.height !== renderHeight) {
      this.resizeFramebuffers(renderWidth, renderHeight)
    }

    return { canvasSize: [width, height], renderSize: [renderWidth, renderHeight] }
  }

  resizeFramebuffers(width, height) {
    const { gl, framebuffers, attachments } = this
    Object.values(framebuffers).forEach(fb => {
      twgl.resizeFramebufferInfo(gl, fb, attachments, width, height)
    })
  }

  updateDebugInfo() {
    this.log.innerHTML = `
      ${this.gpu?.gpu || "n/d"}<br/>
      fps: ${this.fps ?? "n/d"}
    `
  }
}

// Inizializzazione
const demo = new WebGLDemo()

if (import.meta.env.MODE === "development") {
  // webgl-lint va caricato prima di creare il contesto
  import("https://greggman.github.io/webgl-lint/webgl-lint.js")
    .finally(() => demo.initialize())
} else {
  demo.initialize()
}