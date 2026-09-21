import { beforeEach } from "vitest"
import { db } from "../src/lib/db"

async function cleanDatabase() {
  const deleteOrdered = [
    db.jobApplication.deleteMany(),
    db.jobOffer.deleteMany(),
    db.review.deleteMany(),
    db.submission.deleteMany(),
    db.moduleProgress.deleteMany(),
    db.gPA.deleteMany(),
    db.seriousnessScore.deleteMany(),
    db.certificate.deleteMany(),
    db.entryTest.deleteMany(),
    db.enrollment.deleteMany(),
    db.supportTicket.deleteMany(),
    db.forumPost.deleteMany(),
    db.notification.deleteMany(),
    db.promoEvent.deleteMany(),
    db.promoMember.deleteMany(),
    db.promo.deleteMany(),
    db.exercise.deleteMany(),
    db.exam.deleteMany(),
    db.module.deleteMany(),
    db.level.deleteMany(),
    db.track.deleteMany(),
    db.domain.deleteMany(),
    db.company.deleteMany(),
    db.artifact.deleteMany(),
    db.aiUsageEvent.deleteMany(),
    db.promptOverride.deleteMany(),
    db.account.deleteMany(),
    db.session.deleteMany(),
    db.user.deleteMany(),
  ]

  for (const op of deleteOrdered) {
    await op
  }
}

beforeEach(async () => {
  await cleanDatabase()
})
