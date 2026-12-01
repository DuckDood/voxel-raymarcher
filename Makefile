all: obj/ build/ obj/main.c.o obj/vectors.c.o obj/glad.c.o build/voxel 
OSMODE := l

obj/: 
ifeq (${OSMODE}, l)
	mkdir -p obj
else
	mkdir obj
endif

build/: 
ifeq (${OSMODE}, l)
	mkdir -p build
else
	mkdir build
endif

obj/main.c.o: src/main.c src/main.vert src/main.frag 
ifeq (${OSMODE}, l)
	${CC} src/main.c -c -o obj/main.c.o -Iinclude -Iglad/include
else
	${CC} src/main.c -c -o obj/main.c.o -Iinclude -Iglad/include
endif


obj/vectors.c.o: src/vectors.c src/main.vert src/main.frag 
ifeq (${OSMODE}, l)
	${CC} src/vectors.c -c -o obj/vectors.c.o -Iinclude -Iglad/include
else
	${CC} src/vectors.c -c -o obj/vectors.c.o -Iinclude -Iglad/include
endif


obj/glad.c.o: glad/src/glad.c src/main.vert src/main.frag 
ifeq (${OSMODE}, l)
	${CC} glad/src/glad.c -c -o obj/glad.c.o -Iinclude -Iglad/include
else
	${CC} glad/src/glad.c -c -o obj/glad.c.o -Iinclude -Iglad/include
endif


build/voxel: obj/main.c.o obj/vectors.c.o obj/glad.c.o src/main.vert src/main.frag 
ifeq (${OSMODE}, l)
	${CC} obj/main.c.o obj/vectors.c.o obj/glad.c.o -o build/voxel -lm -lSDL3 -lGL
else
	${CC} obj/main.c.o obj/vectors.c.o obj/glad.c.o -o build/voxel -lm -lSDL3 -lGL
endif


clean:
	rm -r obj
	rm -r build
.PHONY: clean


gencommands:
	mkdir emmgtemp
ifeq (${OSMODE}, l)
	clang src/main.c  -Iinclude -Iglad/include -MJ emmgtemp/0.json -fsyntax-only
else
	clang src/main.c  -Iinclude -Iglad/include -MJ emmgtemp/0.json -fsyntax-only
endif
ifeq (${OSMODE}, l)
	clang src/vectors.c  -Iinclude -Iglad/include -MJ emmgtemp/1.json -fsyntax-only
else
	clang src/vectors.c  -Iinclude -Iglad/include -MJ emmgtemp/1.json -fsyntax-only
endif
ifeq (${OSMODE}, l)
	clang glad/src/glad.c  -Iinclude -Iglad/include -MJ emmgtemp/2.json -fsyntax-only
else
	clang glad/src/glad.c  -Iinclude -Iglad/include -MJ emmgtemp/2.json -fsyntax-only
endif
# not cross platform here sad i think
	echo [ > emmgtemp/[
	echo ] > emmgtemp/]
	cat emmgtemp/[ emmgtemp/*.json emmgtemp/] > compile_commands.json
	rm -r emmgtemp
