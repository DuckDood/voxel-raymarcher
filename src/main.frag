#version 300 es
precision highp float;
precision highp isampler3D;

out vec4 FragColor;

uniform vec2 uResolution;

uniform mat4 uCameraRotation;
uniform vec3 uCameraPosition;


uniform isampler3D uVoxelTexture;
uniform int uTextureDimension;
uniform float uTextureWorldLength;


vec3 sunDirection = normalize(vec3(0.9, 1.0, 0.5));

vec3 environmentColor(vec3 direction) {
	vec3 groundSky = direction.y < 0.0? vec3(0.2) : vec3(0.7, 0.7, 0.9);
	vec3 sunColor = vec3(1.0, 1.0, 0.6);
	float sunStrength = pow(max(dot(direction, sunDirection), 0.0), 100.0);

	return groundSky + sunColor * sunStrength;
}

vec3 pixelCoordToTexCoord(vec3 coordinate) {
	return coordinate / float(uTextureDimension);
}



void main() {
	vec2 aspectRatioVector = vec2(uResolution.x / uResolution.y, 1.0);

	vec3 rayPosition = uCameraPosition;
	vec3 rayDirection = (uCameraRotation * vec4(normalize(vec3((gl_FragCoord.xy / uResolution * 2.0 - 1.0) * aspectRatioVector, 1.0)), 1.0)).xyz;

	int count = 0;
	bool hit = false;

	vec3 voxelCoord = rayPosition;
	vec3 stepDir = sign(1./rayDirection);
	vec3 select = sign(1./rayDirection) * 0.5 + 0.5;
	while(true) {
		vec3 texCoord = pixelCoordToTexCoord(voxelCoord);
		if(texture(uVoxelTexture, texCoord).x != 0) {
			hit = true;
			break;
		}

		vec3 planes = floor(voxelCoord) + select;
		vec3 t = (planes - rayPosition) / rayDirection;

		if(t.x < t.y) {
			if(t.x < t.z) {
				voxelCoord.x += stepDir.x;
			} else {
				voxelCoord.z += stepDir.z;
			}
		} else {
			if(t.y < t.z) {
				voxelCoord.y += stepDir.y;

			} else {
				voxelCoord.z += stepDir.z;
			}
		}

		if(count++ > 1000) break;
		/*vec3 texCoord = pixelCoordToTexCoord(rayPosition);
		if(texture(uVoxelTexture, texCoord).x != 0) {
			hit = true;
			break;
		}
		//rayPosition += rayDirection * 0.1;
		vec3 voxelIndex = floor(rayPosition);

		float nextPlaneX = voxelIndex.x + float(rayDirection.x > 0);
		float nextPlaneY = voxelIndex.y + float(rayDirection.y > 0);
		float nextPlaneZ = voxelIndex.z + float(rayDirection.z > 0);

		float tX = (nextPlaneX - rayPosition.x) / rayDirection.x;
		float tY = (nextPlaneY - rayPosition.y) / rayDirection.y;
		float tZ = (nextPlaneZ - rayPosition.z) / rayDirection.z;

		if(count++ > 100) break;*/

	}
	FragColor = vec4(hit? vec3(1./(float(count) / 100.)) : environmentColor(rayDirection), 1.0);
}
