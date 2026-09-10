"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../lib/db");
const certificate_1 = require("../lib/certificate");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
router.get("/:code", async (req, res) => {
    try {
        const certificate = await db_1.db.certificate.findUnique({
            where: { verificationCode: req.params.code },
            include: {
                user: true,
                track: { include: { domain: true } },
            },
        });
        if (!certificate) {
            res.status(404).json({ error: "Certificat introuvable." });
            return;
        }
        const issuedAt = new Date(certificate.issuedAt).toLocaleDateString("fr-FR", {
            day: "numeric",
            month: "long",
            year: "numeric",
        });
        const completedModules = certificate.enrollmentId
            ? await db_1.db.moduleProgress.count({
                where: { enrollmentId: certificate.enrollmentId, status: "COMPLETED" },
            })
            : 0;
        const pdf = await (0, certificate_1.generateCertificatePdf)({
            name: certificate.user.name ?? `${certificate.user.firstName} ${certificate.user.lastName}`,
            trackName: certificate.track.name,
            domainName: certificate.track.domain.name,
            targetJob: certificate.track.targetJob,
            gpa: certificate.finalGpa,
            seriousness: certificate.seriousnessScore,
            completedModules,
            verificationCode: certificate.verificationCode,
            verificationUrl: `${process.env.APP_URL ?? "https://learning-os.com"}/verify/${certificate.verificationCode}`,
            issuedAt,
        });
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `inline; filename="certificat-learning-os-${certificate.verificationCode}.pdf"`);
        res.send(pdf);
    }
    catch (err) {
        logger_1.logger.error("[certificate] pdf generation failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur lors de la génération du certificat." });
    }
});
exports.default = router;
