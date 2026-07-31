# Backend foundation documentation

## Layering

| Layer | Responsibility |
|-------|----------------|
| `routes` | HTTP mounting, middleware chains |
| `controllers` | Request/response only |
| `services` | Business workflows (future modules) |
| `repositories` | Data access via Mongoose |
| `models` | Schemas |
| `validators` | Joi / express-validator |
| `middlewares` | Cross-cutting concerns |
| `helpers` / `utils` | Pure reusable functions |

## Adding a module

1. Create model in `src/models`
2. Repository in `src/repositories`
3. Service in `src/services`
4. Controller in `src/controllers`
5. Validator in `src/validators`
6. Router in `src/routes` and mount in `src/routes/index.ts`
