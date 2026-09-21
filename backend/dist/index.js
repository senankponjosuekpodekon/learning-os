"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const app_1 = require("./app");
const logger_1 = require("./lib/logger");
const port = Number(process.env.PORT) || 3000;
app_1.app.listen(port, "0.0.0.0", () => {
    logger_1.logger.info("[backend] started", { port, env: process.env.NODE_ENV });
});
