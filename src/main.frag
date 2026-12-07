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

	int count;
};

rayInfo castRay(vec3 rayPosition, vec3 rayDirection) {
	// https://www.scratchapixel.com/lessons/3d-basic-rendering/minimal-ray-tracer-rendering-simple-shapes//ray-box-intersection.html
	bool hitBoundingBox = true;
	vec3 normal = vec3(1., 0., 0.);
	int bbHitAxis = 0;

	vec3 tMin = (vec3(0) - rayPosition) / rayDirection;
	vec3 bbtMax = (vec3(uTextureDimension) - rayPosition) / rayDirection;
	float temp;

	if(tMin.x > bbtMax.x) {
		temp = bbtMax.x;
		bbtMax.x = tMin.x;
		tMin.x = temp;
	}
	if(tMin.y > bbtMax.y) {
		temp = bbtMax.y;
		bbtMax.y = tMin.y;
		tMin.y = temp;
	}
	if(tMin.z > bbtMax.z) {
		temp = bbtMax.z;
		bbtMax.z = tMin.z;
		tMin.z = temp;
	}

	if((tMin.x > bbtMax.y) || (tMin.y > bbtMax.x)) {
		hitBoundingBox = false;
	}

	if(tMin.y > tMin.x) {
		tMin.x = tMin.y;
		normal = vec3(0., 1., 0.);
		bbHitAxis = 1;
	}
	if(bbtMax.y < bbtMax.x) bbtMax.x = bbtMax.y;

	if((tMin.x > bbtMax.z) || (tMin.z > bbtMax.x)) {
		hitBoundingBox = false;
	}

	if(tMin.z > tMin.x) {
		tMin.x = tMin.z;
		normal = vec3(0., 0., 1.);
		bbHitAxis = 2;
	}
	if(bbtMax.z < bbtMax.x) {
		bbtMax.x = bbtMax.z;
	}

	if(tMin.x > bbtMax.x) {
		temp = bbtMax.x;
		bbtMax.x = tMin.x;
		tMin.x = temp;
	}

	if(tMin.x < 0. && bbtMax.x < 0.) hitBoundingBox = false;
	if(!(tMin.x < 0.)) { 
		rayPosition += rayDirection * (tMin.x + 0.001);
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

	//float lodLevel = float(int(uTime)/2 % 6); 
	float lodLevel = 0.; 
	float lodPow = pow(2., lodLevel);

	vec3 tDelta = abs(1./rayDirection) * lodPow;
	vec3 voxelPos = rayPosition;
	vec3 pStep = sign(1./rayDirection) * lodPow;
	// JUST this line was aided (not entirely written!) but AIDED by gemini in order to get it to be right.
	// these parts were helped by gemini: vec3 tMax = (floor(voxelPos / lodPow) * lodPow + ((pStep/lodPow) * 0.5 + 0.5) * lodPow - rayPosition) / rayDirection;
	//                                                                ^^^^^^^^^^^^^^^^^^          ^^^^^^^              ^^^^^^^^^
	// i wasn't sure how to use lodPow with tmax correctly but the solution makes sense.
	// lowkey dissapointed I wasn't able to figure it out on my own or find a solution online though
	vec3 tMax = (floor(voxelPos / lodPow) * lodPow + ((pStep/lodPow) * 0.5 + 0.5) * lodPow - rayPosition) / rayDirection;
	rayInfo info;
	info.hit = false;

	int count = 0;
	int axis = bbHitAxis;
	info.position = rayPosition;

	while(hitBoundingBox) {
		if((voxelPos.x > float(uTextureDimension)) || (voxelPos.y > float(uTextureDimension)) || (voxelPos.z > float(uTextureDimension))
			||
		(voxelPos.x < 0.) || (voxelPos.y < 0.) || (voxelPos.z < 0.)) {
			break;
		}

		vec3 texCoord = pixelCoordToTexCoord(voxelPos);
		if(textureLod(uVoxelTexture, texCoord, lodLevel).x != 0) {
			info.hit = true;
			break;
		}

		info.position = rayPosition + rayDirection * (0.001 + min(min(tMax.x, tMax.y), tMax.z)); // 0.001 solves floating point precision errors for reasons i believe mortals cannot comprehend


		if(tMax.x < tMax.y) {
			if(tMax.x < tMax.z) {
				voxelPos.x += pStep.x;
				axis = 0;
				tMax.x += tDelta.x;
			} else {
				voxelPos.z += pStep.z;
				axis = 2;
				tMax.z += tDelta.z;
			}
		} else {
			if(tMax.y < tMax.z) {
				voxelPos.y += pStep.y;
				axis = 1;
				tMax.y += tDelta.y;
			} else {
				voxelPos.z += pStep.z;
				axis = 2;
				tMax.z += tDelta.z;
			}
		}
		count++;
		//if(count++ > 1000) break;
	}
	switch(axis) {
		case 0:	
			normal = vec3(1, 0, 0);
			info.uv = fract(info.position).yz;
			break;
		case 1:	
			normal = vec3(0, 1, 0);
			info.uv = fract(info.position).xz;
			break;
		case 2:	
			normal = vec3(0, 0, 1);
			info.uv = fract(info.position).xy;
			break;
	}


	normal *= -pStep / lodPow;
	info.count = count;
	info.normal = normal;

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
	rayInfo shadowInfo = castRay(info.position + info.normal * 0.01, sunDirection);
	if(shadowInfo.hit) lightness = 0.;

	lightness = max(lightness, 0.25);
	FragColor = vec4(info.hit? color * lightness : environmentColor(rayDirection), 1.0);
	//FragColor = vec4(info.hit? vec3(1. / (float(info.count) / 10.)): environmentColor(rayDirection), 1.0);
	//FragColor = vec4(info.hit? info.position / float(uTextureDimension): environmentColor(rayDirection), 1.0);
	//FragColor = vec4(info.hit? info.position / float(uTextureDimension) * lightness: environmentColor(rayDirection), 1.0);
	//FragColor = vec4(pow(FragColor.xyz, vec3(1./2.2)), 1.);
}
