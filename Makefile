.PHONY: help env up up-app down logs ps

help:
	@echo "Available targets:"
	@echo "  make env     Create backend/.env and frontend/.env from .env.example if missing"
	@echo "  make up      Create default .env files and start all services (backend, frontend, mediamtx, rtsp-test-publisher)"
	@echo "  make up-app  Create default .env files and start only backend and frontend (no mediamtx / rtsp-test-publisher)"
	@echo "  make down    Stop and remove all containers"
	@echo "  make logs    Follow container logs"
	@echo "  make ps      Show container status"

env:
	@[ -f backend/.env ] || (cp backend/.env.example backend/.env && echo "Created backend/.env from backend/.env.example")
	@[ -f frontend/.env ] || (cp frontend/.env.example frontend/.env && echo "Created frontend/.env from frontend/.env.example")

up: env
	docker compose up -d --build

up-app: env
	docker compose up -d --build backend frontend

down:
	docker compose down

logs:
	docker compose logs -f

ps:
	docker compose ps
