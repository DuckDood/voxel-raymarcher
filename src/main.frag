#version 300 es
precision highp float;
precision highp isampler3D;

uniform float uTime;

out vec4 FragColor;

uniform vec2 uResolution;

uniform mat4 uCameraRotation;
uniform vec3 uCameraPosition;


uniform isampler3D uVoxelTexture;
uniform int uTextureDimension;
uniform float uTextureWorldLength;

uniform sampler2D uFaceTexture;


vec3 sunDirection = normalize(vec3(cos(0.), 1.0, sin(0.)));

vec3 environmentColor(vec3 direction) {
	vec3 groundSky = direction.y < 0.0? vec3(0.2) : vec3(0.7, 0.7, 0.9);
	vec3 sunColor = vec3(1.0, 1.0, 0.6);
	float sunStrength = pow(max(dot(direction, sunDirection), 0.0), 100.0);

	return groundSky + sunColor * sunStrength;
}

vec3 pixelCoordToTexCoord(vec3 coordinate) {
	return coordinate / float(uTextureDimension);
}



struct rayInfo {
	bool hit;
	vec3 normal;
	vec2 uv;
	vec3 position;
};

rayInfo castRay(vec3 rayPosition, vec3 rayDirection) {
	// https://www.scratchapixel.com/lessons/3d-basic-rendering/minimal-ray-tracer-rendering-simple-shapes//ray-box-intersection.html
	bool hitBoundingBox = true;
	vec3 normal = vec3(1., 0., 0.);
	int bbHitAxis = 0;

	vec3 tMin = (vec3(0) - rayPosition) / rayDirection;
	vec3 tMax = (vec3(uTextureDimension) - rayPosition) / rayDirection;
	float temp;

	if(tMin.x > tMax.x) {
		temp = tMax.x;
		tMax.x = tMin.x;
		tMin.x = temp;
	}
	if(tMin.y > tMax.y) {
		temp = tMax.y;
		tMax.y = tMin.y;
		tMin.y = temp;
	}
	if(tMin.z > tMax.z) {
		temp = tMax.z;
		tMax.z = tMin.z;
		tMin.z = temp;
	}

	if((tMin.x > tMax.y) || (tMin.y > tMax.x)) {
		hitBoundingBox = false;
	}

	if(tMin.y > tMin.x) {
		tMin.x = tMin.y;
		normal = vec3(0., 1., 0.);
		bbHitAxis = 1;
	}
	if(tMax.y < tMax.x) tMax.x = tMax.y;

	if((tMin.x > tMax.z) || (tMin.z > tMax.x)) {
		hitBoundingBox = false;
	}

	if(tMin.z > tMin.x) {
		tMin.x = tMin.z;
		normal = vec3(0., 0., 1.);
		bbHitAxis = 2;
	}
	if(tMax.z < tMax.x) {
		tMax.x = tMax.z;
	}

	if(tMin.x > tMax.x) {
		temp = tMax.x;
		tMax.x = tMin.x;
		tMin.x = temp;
	}

	if(tMin.x < 0. && tMax.x < 0.) hitBoundingBox = false;
	if(!(tMin.x < 0.)) { 
		rayPosition += rayDirection * (tMin.x + 0.08);
	}


	

	bool hit = false;

	// https://www.youtube.com/watch?v=ztkh1r1ioZo
	vec2 voxelUV;
	switch(bbHitAxis) {
		case 0:
			voxelUV = fract(rayPosition.yz);
			break;
		case 1:
			voxelUV = fract(rayPosition.xz);
			break;
		case 2:
			voxelUV = fract(rayPosition.xy);
			break;
	}

	float lodLevel = float(int(uTime) % 8);
	vec3 voxelCoord = rayPosition;
	vec3 stepDir = sign(1./rayDirection);
	vec3 select = (sign(1./rayDirection) * 0.5 + 0.5);
	vec3 planes = floor(voxelCoord) + select;
	vec3 delta = abs(1./rayDirection);
	vec3 t = (planes - rayPosition) / rayDirection;
	vec3 hitPos = voxelCoord;

	while(hitBoundingBox) {
		vec3 texCoord = pixelCoordToTexCoord(voxelCoord);
		if(max(max(texCoord.x, texCoord.y), texCoord.z) >= 1. || min(min(texCoord.x, texCoord.y), texCoord.z) <= 0.) break;
		if(textureLod(uVoxelTexture, texCoord, lodLevel).x != 0) {
			hit = true;
			break;
		}


		if(t.x < t.y) {
			if(t.x < t.z) {
				float tAxis = t.x;
				vec3 localPos = rayPosition + rayDirection * tAxis - floor(voxelCoord);
				hitPos = rayPosition + rayDirection * tAxis;
				voxelUV = localPos.yz;
				voxelCoord.x += stepDir.x;
				normal = vec3(1., 0., 0.);
				t.x += delta.x;
			} else {
				float tAxis = t.z;
				vec3 localPos = rayPosition + rayDirection * tAxis - floor(voxelCoord);
				hitPos = rayPosition + rayDirection * tAxis;
				voxelUV = localPos.xy;
				voxelCoord.z += stepDir.z;
				normal = vec3(0., 0., 1.);
				t.z += delta.z;
			}
		} else {
			if(t.y < t.z) {
				float tAxis = t.y;
				vec3 localPos = rayPosition + rayDirection * tAxis - floor(voxelCoord);
				hitPos = rayPosition + rayDirection * tAxis;
				voxelUV = localPos.xz;
				voxelCoord.y += stepDir.y;
				normal = vec3(0., 1., 0.);
				t.y += delta.y;
			} else {
				float tAxis = t.z;
				vec3 localPos = rayPosition + rayDirection * tAxis - floor(voxelCoord);
				hitPos = rayPosition + rayDirection * tAxis;
				voxelUV = localPos.xy;
				voxelCoord.z += stepDir.z;
				normal = vec3(0., 0., 1.);
				t.z += delta.z;
			}
		}
	}

	normal *= -stepDir;

	rayInfo info;
	info.hit = hit;
	info.normal = normal;
	info.uv = voxelUV;
	info.position = hitPos;

	return info;
}


void main() {
	sunDirection = normalize(vec3(cos(uTime), 0.75, sin(uTime)));
	vec2 aspectRatioVector = vec2(uResolution.x / uResolution.y, 1.0);

	vec3 rayPosition = uCameraPosition;
	vec3 rayDirection = (uCameraRotation * vec4(normalize(vec3((gl_FragCoord.xy / uResolution * 2.0 - 1.0) * aspectRatioVector, 1.0)), 1.0)).xyz;

	int count = 0;


	rayInfo info = castRay(rayPosition, rayDirection);
	vec3 color = texture(uFaceTexture, info.uv).xyz;
	//FragColor = vec4(hit? color *  (dot(normal, sunDirection) * 0.5 + 0.5): environmentColor(rayDirection) + float(hitBoundingBox) * 0.1, 1.0);
	float lightness = dot(info.normal, sunDirection);
	rayInfo shadowInfo = castRay(info.position + info.normal * 0.001, sunDirection);
	if(shadowInfo.hit) lightness = 0.;

	lightness = max(lightness, 0.25);
	FragColor = vec4(info.hit? color * lightness : environmentColor(rayDirection), 1.0);
	//FragColor = vec4(pow(FragColor.xyz, vec3(1./2.2)), 1.);
}
