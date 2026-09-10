"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emitSubmissionEvent = emitSubmissionEvent;
exports.subscribeToSubmission = subscribeToSubmission;
const node_events_1 = require("node:events");
const emitter = new node_events_1.EventEmitter();
emitter.setMaxListeners(0);
function emitSubmissionEvent(channel, event) {
    emitter.emit(channel, event);
}
function subscribeToSubmission(channel, handler) {
    emitter.on(channel, handler);
    return () => emitter.off(channel, handler);
}
