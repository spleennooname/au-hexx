
precision highp float;

uniform sampler2D newTexture;
uniform sampler2D oldTexture;

uniform vec2 uResolution;
uniform float uPersistence;

#define R uResolution

void main() {
    vec2 uv = gl_FragCoord.xy / R.xy;
    gl_FragColor = mix(
            texture2D(newTexture, uv),
            texture2D(oldTexture, uv),
            uPersistence
        );
}
