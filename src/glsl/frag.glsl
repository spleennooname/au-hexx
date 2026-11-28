precision highp float;
precision highp int;

uniform sampler2D uPatternTexture;

uniform vec2 uResolution;
uniform float uTime;

varying vec3 vCameraPos;
varying mat3 vRotation;
varying vec3 vOffset;
varying vec2 vPrism;

#define R uResolution
#define time uTime

#define PI 3.141

#define LOOK_AT vec3(0., 0., 0.)
#define UP vec3(0., 0., 2.)

#define COLOR_GLOW vec4(0.9686, 0.6196, 0.0196, 1.0)
#define COLOR_BACKGROUND vec4(0.8627, 0.3804, 0.0588, 1.0)

#define MIN_DIST 5.
// no geometry past this ray length: the fractal fits a radius of ~15,
// the camera sits ~11.2 from the origin
#define FAR_EXIT 30.
#define MAX_STEPS 32

#define FOV 54.
// rapporto larghezza/altezza del quadro in portrait: gli schermi più stretti ne tagliano i lati
#define PORTRAIT_ASPECT .75

#define LIGHT_DIR normalize(vec3(-.7, .3, .65))
#define SHADOW_TINT vec3(.22, .08, .16)
#define COLOR_SPECULAR vec3(1., .72, .2)

vec4 tunnel(sampler2D texture, vec2 uv, float t) {
    vec2 p = -1.0 + 2.0 * uv;

    t *= 0.2;

    p += vec2(cos(t), sin(t)) * .25;

    float
    a = atan(p.y, p.x),
    r = length(p);

    vec2 newUv = vec2(
            1.0 / r + t,
            a * 2. / PI + t
        );

    return (1. - texture2D(texture, newUv)) * 0.025 * r * r;
}

float sdHexPrism(vec3 p, vec2 h) {
    vec3 q = abs(p);
    float x = 0.5;
    float y = 0.5;
    return max(q.z - h.y, max((q.x * x + q.y * y), q.y) - h.x);
}

float map(vec3 p) {
    p = abs(p * vRotation + vec3(0.0, 0., -1.5));
    p -= vOffset;

    p = abs(p * vRotation + vec3(0.0, 0., -3.5));
    p -= vOffset;

    p = abs(p * vRotation + vec3(0.0, 0., -0.5));
    p -= vOffset;

    return sdHexPrism(p, vPrism);
}

// Tetrahedral normal, to save a couple of "glow" calls. Courtesy of IQ.
vec3 calcGradient(in vec3 p) {
    // Note the slightly increased sampling distance, to alleviate
    // artifacts due to hit point inaccuracies.
    vec2 e = vec2(.0025, -.0025);
    return (
        e.xyy * map(p + e.xyy) +
            e.yyx * map(p + e.yyx) +
            e.yxy * map(p + e.yxy) +
            e.xxx * map(p + e.xxx)
    ) / (4. * e.x * e.x);
}

vec3 calcNormal(in vec3 p) {
    return normalize(calcGradient(p));
}

// map() underestimates the distance from slanted faces, so an open surface
// is expected to read h * slope (the gradient length) at h along the normal
float calcOcclusion(vec3 p, vec3 n, float slope) {
    float occlusion = 0., weight = 1.;
    for (int i = 1; i <= 5; i++) {
        float h = .14 * float(i);
        occlusion += max(h * slope - map(p + n * h), 0.) * weight;
        weight *= .7;
    }
    return clamp(1. - 1.4 * occlusion, 0., 1.);
}

// depth cues layered on the reflective shading: rgb only, because alpha
// sets how much of the page background shows through
vec3 addDepth(vec3 color, vec3 p, vec3 n, float slope, vec3 rd, float t) {
    float ao = calcOcclusion(p, n, slope);
    float diffuse = .5 + .5 * dot(n, LIGHT_DIR);
    float shade = ao * mix(.45, 1.65, diffuse * diffuse);
    float specular = pow(max(dot(n, normalize(LIGHT_DIR - rd)), 0.), 24.) * ao;

    vec3 lit = color * mix(SHADOW_TINT, vec3(1.), shade)
        + specular * COLOR_SPECULAR * (.08 + .5 * color);

    // farther surfaces recede
    return lit * (1. - .25 * smoothstep(9., 18., t));
}

struct Ray {
    vec3 org;
    vec3 dir;
};

Ray castRay(vec3 center, vec3 lookAt, vec3 up, vec2 uv, float fov, float aspect) {
    Ray ray;

    ray.org = center;

    vec3 dir = normalize(lookAt - center);

    up = normalize(up - dir * dot(dir, up));

    vec3 right = cross(dir, up);

    uv = 2. * uv - 1.;

    fov *= PI / 100.;
    float tn = tan(fov / 2.);

    // il FOV vale sul lato corto: l'altezza in landscape, la larghezza in portrait
    vec2 extent = aspect > 1. ? vec2(aspect, 1.) : vec2(1., 1. / aspect);

    ray.dir = normalize(dir + tn * (right * uv.x * extent.x + up * uv.y * extent.y));

    return ray;
}

vec4 selfReflect(vec3 ro, vec3 rd) {
    vec4 col = vec4(0.);

    float d,
    minDist = MIN_DIST,
    dist = 1e-2;

    vec3 p;

    for (int i = 0; i < 16; i++) {
        p = ro + dist * rd;
        d = map(p);
        if (dist > FAR_EXIT) break;
        dist += d;
        minDist = min(minDist, d);
    }

    if (d < MIN_DIST) {
        vec3
        n = calcNormal(p),
        r = reflect(rd, n);
        vec4 refl = vec4(r, 1.) * COLOR_BACKGROUND;
        float rf = 1. - abs(dot(rd, n)) * 1.;
        col = rf * refl * rf;
    } else {
        col = vec4(rd, 1.) * COLOR_BACKGROUND + (1e-2 / minDist) * COLOR_GLOW;
    }
    return clamp(col, 0., 1.);
}

vec4 renderScene(vec3 ro, vec3 rd) {
    vec4 col = vec4(0);
    vec3 p;

    float
    t = 0.0,
    d = 0.0,
    minDist = MIN_DIST;

    float ac = 0.;

    for (int i = 0; i < MAX_STEPS; i++) {
        p = ro + t * rd;
        d = map(p);
        ac += exp(-d);
        if (t > FAR_EXIT) break;
        t += d;
        minDist = min(minDist, d);
    }

    // Attenuating the light, based on distance.
    //float atten = 1. / (1. + lDist*.2 + lDist*lDist*.1);

    if (d < MIN_DIST) {
        vec3
        g = calcGradient(p),
        n = normalize(g),
        r = reflect(rd, n);

        vec4 refl = selfReflect(p, r);
        float rf = 1.0 - abs(dot(rd, n));
        col = ac * refl * rf * rf;

        // only where the ray converged on a surface: soft halos stay as they are
        float surface = 1. - smoothstep(.02, .2, abs(d));
        vec3 base = clamp(col.rgb, 0., 1.);
        col.rgb = mix(base, addDepth(base, p, n, length(g), rd, t), surface);
    }
    else
    {
        col = (0.05 / minDist) * COLOR_GLOW;
    }
    return max(col, 0.);
}

void main() {
    // come fitView di aberrationz: in portrait un quadro di rapporto PORTRAIT_ASPECT
    // copre lo schermo in altezza e i lati escono (crop in uv).
    // In landscape e negli schermi più larghi del quadro non si taglia nulla
    float aspect = R.x / R.y;
    float frameAspect = max(aspect, PORTRAIT_ASPECT);
    vec2 uv = .5 + (gl_FragCoord.xy / R.xy - .5) * vec2(aspect / frameAspect, 1.);

    Ray ray = castRay(vCameraPos, LOOK_AT, UP, uv, FOV, frameAspect);

    vec4 ct = tunnel(uPatternTexture, uv, time);

    vec4 cr = renderScene(ray.org, ray.dir);

    gl_FragColor = max( cr + ct, 0.);
}
