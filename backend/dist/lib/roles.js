"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ADMIN_ROLES = void 0;
exports.isAdmin = isAdmin;
exports.ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
function isAdmin(role) {
    return exports.ADMIN_ROLES.includes(role);
}
