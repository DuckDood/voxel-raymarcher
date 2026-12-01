#version 300 es
precision highp float;

out vec4 FragColor;

uniform vec2 uResolution;
uniform mat4 uCameraRotation;

void main() {
	vec3 rayDirection = (uCameraRotation * vec4(normalize(vec3(gl_FragCoord.xy / uResolution * 2.0 - 1.0, 1.0)), 1.0)).xyz;
	FragColor = vec4(rayDirection, 1.0);
}
