#include <SDL3/SDL_stdinc.h>
#include <SDL3/SDL_surface.h>
#include <stdlib.h>
#include <stdio.h>
#include <math.h>

#define SDL_MAIN_USE_CALLBACKS
#include <SDL3/SDL.h>
#include <SDL3/SDL_video.h>
#include <SDL3/SDL_main.h>

#include <glad/glad.h>

#include <vectors.h>

#define WIDTH 800
#define HEIGHT 600

#define TEXTURE_DIMENSION 512

struct progstate {
	SDL_Window *window;
	SDL_GLContext gl_context;

	GLuint screen_tri_vao;
	GLuint screen_tri_vbo;

	GLuint screen_program;

	int screen_width;
	int screen_height;

	vec3 cam_pos;
	vec3 cam_rotation; // 0,1,2 for pitch,yaw,roll

	GLuint voxel_texture;

	GLuint face_texture;

	GLubyte *voxel_data;
};



SDL_AppResult SDL_AppInit(void **appstate, int argc, char **argv) {
	*appstate = calloc(1, sizeof(struct progstate));

	struct progstate *st = *appstate;
	if(st == NULL) {
		// cooked atp
		fprintf(stderr, "Failed to allocate memory for program state, exiting\n");
		fflush(stderr);
		return SDL_APP_FAILURE;
	}

	st->screen_width = WIDTH;
	st->screen_height = HEIGHT;

	if(!SDL_Init(SDL_INIT_VIDEO)) {
		fprintf(stderr, "Failed to initialize SDL3: %s\n", SDL_GetError());
		fflush(stderr);
		return SDL_APP_FAILURE;
	}

	SDL_GL_SetAttribute(SDL_GL_CONTEXT_MAJOR_VERSION, 3);
	SDL_GL_SetAttribute(SDL_GL_CONTEXT_MINOR_VERSION, 3);

	st->window = SDL_CreateWindow("raymarcher", WIDTH, HEIGHT, SDL_WINDOW_OPENGL | SDL_WINDOW_RESIZABLE);
	if(st->window == NULL) {
		fprintf(stderr, "Failed to create SDL3 window: %s\n", SDL_GetError());
		fflush(stderr);
		return SDL_APP_FAILURE;
	}

	st->gl_context = SDL_GL_CreateContext(st->window);
	if(st->gl_context == NULL) {
		fprintf(stderr, "Failed to create SDL3 OpenGL context: %s\n", SDL_GetError());
		fflush(stderr);
		return SDL_APP_FAILURE;
	}

	if(!SDL_GL_MakeCurrent(st->window, st->gl_context)) {
		fprintf(stderr, "Failed to create set GL context to window: %s\n", SDL_GetError());
		fflush(stderr);
		return SDL_APP_FAILURE;
	}

#ifndef __EMSCRIPTEN__
	if(!gladLoadGLLoader((GLADloadproc)SDL_GL_GetProcAddress)) {
		fprintf(stderr, "Failed to init GLAD.");
		return SDL_APP_FAILURE;
	}
#endif

	SDL_GL_SetSwapInterval(1);

	GLfloat tri_vertices[6] = {
		-5, -5,
		5, -5,
		0, 5
	};


	glGenVertexArrays(1, &st->screen_tri_vao);
	glGenBuffers(1, &st->screen_tri_vbo);

	glBindVertexArray(st->screen_tri_vao);
	glBindBuffer(GL_ARRAY_BUFFER, st->screen_tri_vbo);
	
	glBufferData(GL_ARRAY_BUFFER, sizeof(tri_vertices), tri_vertices, GL_STATIC_DRAW);

	glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 2 * sizeof(float), (void*)0);
	glEnableVertexAttribArray(0);


	const char *vertex_shader_source = (const char[]){
		#embed "main.vert"
		,'\0'
	};

	const char *fragment_shader_source = (const char[]){
		#embed "main.frag"
		,'\0'
	};

	GLuint vertex_shader = glCreateShader(GL_VERTEX_SHADER);
	GLuint fragment_shader = glCreateShader(GL_FRAGMENT_SHADER);

	glShaderSource(vertex_shader, 1, &vertex_shader_source, NULL);
	glCompileShader(vertex_shader);

	glShaderSource(fragment_shader, 1, &fragment_shader_source, NULL);
	glCompileShader(fragment_shader);

	int compile_status;
	GLchar info_log[1024];

	glGetShaderiv(vertex_shader, GL_COMPILE_STATUS, &compile_status);
	if(!compile_status) {
		glGetShaderInfoLog(vertex_shader, 1024, NULL, info_log);
		fprintf(stderr, "Failed to compile vertex shader:\n%s\n", info_log);
		return SDL_APP_FAILURE;
	}

	glGetShaderiv(fragment_shader, GL_COMPILE_STATUS, &compile_status);
	if(!compile_status) {
		glGetShaderInfoLog(fragment_shader, 1024, NULL, info_log);
		fprintf(stderr, "Failed to compile fragment shader:\n%s\n", info_log);
		return SDL_APP_FAILURE;
	}

	st->screen_program = glCreateProgram();
	glAttachShader(st->screen_program, vertex_shader);
	glAttachShader(st->screen_program, fragment_shader);

	glLinkProgram(st->screen_program);

	glGetProgramiv(st->screen_program, GL_LINK_STATUS, &compile_status);

	if(!compile_status) {
		glGetProgramInfoLog(st->screen_program, 512, NULL, info_log);
		fprintf(stderr, "Failed to link shader program:\n%s\n", info_log);
	}

	glDeleteShader(vertex_shader);
	glDeleteShader(fragment_shader);

	st->voxel_data = calloc(TEXTURE_DIMENSION*TEXTURE_DIMENSION*TEXTURE_DIMENSION, sizeof(GLubyte));
	//st->voxel_data[1] = 1;
	//st->voxel_data[2] = 1;
	//st->voxel_data[3] = 1;
	//st->voxel_data[256] = 1;
	//st->voxel_data[260] = 1;
	/*for(int i = 0; i < TEXTURE_DIMENSION; ++i) {
		float height = sin(i / 10.) * 10 + 20;
		for(int j = 0; j < TEXTURE_DIMENSION; ++j) {
			for(int k = 0; k < (int)height; ++k) {
				st->voxel_data[i + k * TEXTURE_DIMENSION + j * TEXTURE_DIMENSION * TEXTURE_DIMENSION] = 1;
			}
		}
	}*/

	for(int i = 0; i < TEXTURE_DIMENSION; ++i) {
		for(int j = 0; j < TEXTURE_DIMENSION; ++j) {
			float height = pow(sin(i/10.) + cos(j/10.), 2) * 10 + 20;
			for(int k = 0; k < (int)height; ++k) {
				st->voxel_data[i + k * TEXTURE_DIMENSION + j * TEXTURE_DIMENSION * TEXTURE_DIMENSION] = 1;
			}
		}
	}

	glGenTextures(1, &st->voxel_texture);
	glActiveTexture(GL_TEXTURE0);
	glBindTexture(GL_TEXTURE_3D, st->voxel_texture);
	
	glTexParameteri(GL_TEXTURE_3D, GL_TEXTURE_WRAP_S, GL_REPEAT);
	glTexParameteri(GL_TEXTURE_3D, GL_TEXTURE_WRAP_R, GL_REPEAT);
	glTexParameteri(GL_TEXTURE_3D, GL_TEXTURE_WRAP_T, GL_REPEAT);

	glTexParameteri(GL_TEXTURE_3D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
	glTexParameteri(GL_TEXTURE_3D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);

	glTexImage3D(GL_TEXTURE_3D, 0, GL_R8I, TEXTURE_DIMENSION, TEXTURE_DIMENSION, TEXTURE_DIMENSION, 0, GL_RED_INTEGER, GL_UNSIGNED_BYTE, st->voxel_data);
	glGenerateMipmap(GL_TEXTURE_3D);

	GLubyte *temp_octree_data = calloc((TEXTURE_DIMENSION / 2) * (TEXTURE_DIMENSION / 2) * (TEXTURE_DIMENSION / 2), sizeof(GLubyte));

	for(int i = 1; i < 8; ++i) {
		/*int octree_dimension = TEXTURE_DIMENSION / pow(2, i);
		for(int width = 0; width < octree_dimension; ++width) {
			for(int height = 0; height < octree_dimension; ++height) {
				for(int depth = 0; depth < octree_dimension; ++depth) {
					temp_octree_data[width + height * octree_dimension + depth * octree_dimension * octree_dimension] = 0;

					for(int minor_width = 0; minor_width <= i; ++minor_width) {
						for(int minor_height = 0; minor_height <= i; ++minor_height) {
							for(int minor_depth = 0; minor_depth <= i; ++minor_depth) {
								int total_width = width * i + minor_width;
								int total_height = height * i + minor_height;
								int total_depth = depth * i + minor_depth;
								if(st->voxel_data[total_width + total_height * octree_dimension + total_depth * octree_dimension * octree_dimension] != 0) {
									temp_octree_data[width + height * octree_dimension + depth * octree_dimension * octree_dimension] = 1;
								}
							}
						}
					}

				}
			}
		}*/
		int division_size = 1;
		for(int j = 0; j < i; ++j) {
			division_size *= 2;
		}

		for(int width = 0; width < TEXTURE_DIMENSION / division_size; ++width) {
			for(int height = 0; height < TEXTURE_DIMENSION / division_size; ++height) {
				for(int depth = 0; depth < TEXTURE_DIMENSION / division_size; ++depth) {
					int filled = false;

					for(int minor_width = 0; minor_width < division_size; ++minor_width) {
						for(int minor_height = 0; minor_height < division_size; ++minor_height) {
							for(int minor_depth = 0; minor_depth < division_size; ++minor_depth) {
								filled = st->voxel_data[(division_size*width + minor_width) + (division_size*height + minor_height) * TEXTURE_DIMENSION + (division_size*depth + minor_depth) * TEXTURE_DIMENSION * TEXTURE_DIMENSION] || filled;
							}
						}
					}
					
					temp_octree_data[width + height * TEXTURE_DIMENSION / division_size + depth * TEXTURE_DIMENSION / division_size * TEXTURE_DIMENSION / division_size] = filled;
				}
			}
		}
		glTexImage3D(GL_TEXTURE_3D, i, GL_R8I, TEXTURE_DIMENSION/division_size, TEXTURE_DIMENSION/division_size, TEXTURE_DIMENSION/division_size, 0, GL_RED_INTEGER, GL_UNSIGNED_BYTE, temp_octree_data);
	}

	free(temp_octree_data);

	glGenTextures(1, &st->face_texture);
	glActiveTexture(GL_TEXTURE1);
	glBindTexture(GL_TEXTURE_2D, st->face_texture);

	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_REPEAT);

	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST_MIPMAP_LINEAR);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);

	SDL_Surface *dirt_texture_im = SDL_LoadPNG("res/dirt.png");
	SDL_Surface *dirt_texture = SDL_ConvertSurface(dirt_texture_im, SDL_PIXELFORMAT_RGBA32);

	glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, dirt_texture->w, dirt_texture->h, 0, GL_RGBA, GL_UNSIGNED_BYTE, dirt_texture->pixels);
	glGenerateMipmap(GL_TEXTURE_2D);
	SDL_DestroySurface(dirt_texture);
	SDL_DestroySurface(dirt_texture_im);
	

	st->cam_rotation = (vec3){0};

	return SDL_APP_CONTINUE;
}

void SDL_AppQuit(void *appstate, SDL_AppResult result) {
	if(appstate == NULL) return;
	struct progstate *st = appstate;

	glDeleteVertexArrays(1, &st->screen_tri_vao);
	glDeleteBuffers(1, &st->screen_tri_vbo);

	glDeleteProgram(st->screen_program);

	glDeleteTextures(1, &st->voxel_texture);

	SDL_GL_DestroyContext(st->gl_context);
	SDL_DestroyWindow(st->window);

	free(st->voxel_data);
	free(appstate);
}

SDL_AppResult SDL_AppEvent(void *appstate, SDL_Event *event) {
	struct progstate *st = appstate;

	switch(event->type) {
		case SDL_EVENT_QUIT:
			return SDL_APP_SUCCESS;
			break;
		case SDL_EVENT_WINDOW_RESIZED:
			st->screen_width = event->window.data1;
			st->screen_height = event->window.data2;
			glViewport(0, 0, st->screen_width, st->screen_height);
			break;
		case SDL_EVENT_MOUSE_MOTION:
			st->cam_rotation[0] += event->motion.yrel / st->screen_height;
			st->cam_rotation[1] += event->motion.xrel / st->screen_height;

			if(st->cam_rotation[0] < -3.141/2) st->cam_rotation[0] = -3.141/2;
			if(st->cam_rotation[0] > 3.141/2) st->cam_rotation[0] = 3.141/2;

			break;
		case SDL_EVENT_MOUSE_BUTTON_DOWN:
			SDL_SetWindowRelativeMouseMode(st->window, 1);
			break;
	}

	return SDL_APP_CONTINUE;
}

SDL_AppResult SDL_AppIterate(void *appstate) {
	struct progstate *st = appstate;

	const _Bool *kbd_state = SDL_GetKeyboardState(NULL);

	if(kbd_state[SDL_SCANCODE_W]) {
		st->cam_pos[0] += sin(st->cam_rotation[1]) * cos(st->cam_rotation[0]);
		st->cam_pos[2] += cos(st->cam_rotation[1]) * cos(st->cam_rotation[0]);
		st->cam_pos[1] -= sin(st->cam_rotation[0]);
	}

	if(kbd_state[SDL_SCANCODE_S]) {
		st->cam_pos[0] -= sin(st->cam_rotation[1]) * cos(st->cam_rotation[0]);
		st->cam_pos[2] -= cos(st->cam_rotation[1]) * cos(st->cam_rotation[0]);
		st->cam_pos[1] += sin(st->cam_rotation[0]);
	}

	if(kbd_state[SDL_SCANCODE_A]) {
		st->cam_pos[0] -= cos(st->cam_rotation[1]) * 1;
		st->cam_pos[2] += sin(st->cam_rotation[1]) * 1;
	}

	if(kbd_state[SDL_SCANCODE_D]) {
		st->cam_pos[0] += cos(st->cam_rotation[1]) * 1;
		st->cam_pos[2] -= sin(st->cam_rotation[1]) * 1;
	}

	


	mat4 camera_rotation_matrix = gen_rotation_matrix(st->cam_rotation[1], st->cam_rotation[0], st->cam_rotation[2]);

	glClearColor(0, 0, 1, 1);
	glClear(GL_COLOR_BUFFER_BIT);

	glBindVertexArray(st->screen_tri_vao);
	glUseProgram(st->screen_program);

	glActiveTexture(GL_TEXTURE0);
	glBindTexture(GL_TEXTURE_3D, st->voxel_texture);

	glActiveTexture(GL_TEXTURE1);
	glBindTexture(GL_TEXTURE_2D, st->face_texture);

	glUniform2f(glGetUniformLocation(st->screen_program, "uResolution"), st->screen_width, st->screen_height);
	glUniformMatrix4fv(glGetUniformLocation(st->screen_program, "uCameraRotation"), 1, GL_FALSE, (GLfloat*)&camera_rotation_matrix);
	glUniform3fv(glGetUniformLocation(st->screen_program, "uCameraPosition"), 1, (GLfloat*)&st->cam_pos);
	glUniform1i(glGetUniformLocation(st->screen_program, "uTextureDimension"), TEXTURE_DIMENSION);

	glUniform1i(glGetUniformLocation(st->screen_program, "uVoxelTexture"), 0);
	glUniform1i(glGetUniformLocation(st->screen_program, "uFaceTexture"), 1);

	glUniform1f(glGetUniformLocation(st->screen_program, "uTime"), SDL_GetTicks() / 1000.f);


	glDrawArrays(GL_TRIANGLES, 0, 3);

	SDL_GL_SwapWindow(st->window);
	return SDL_APP_CONTINUE;
}
