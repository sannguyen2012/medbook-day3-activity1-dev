const express = require("express");
const waitingListService = require("../services/waitingListService");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");

const router = express.Router();

router.post("/waiting-list", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const result = await waitingListService.registerWaitingList({
      patientId: req.user.patientId,
      doctorId: req.body.doctorId,
      preferredDate: req.body.preferredDate,
      replaceAppointmentId: req.body.replaceAppointmentId,
    });

    if (result.redirect) {
      return res.status(200).json({
        redirect: true,
        message: result.message,
        availableSlots: result.availableSlots,
      });
    }

    return res.status(201).json({ data: result.entry });
  } catch (error) {
    return next(error);
  }
});

router.get("/my-waiting-list", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const entries = await waitingListService.listMyWaitingList(req.user.patientId);
    return res.json({ data: entries });
  } catch (error) {
    return next(error);
  }
});

router.delete("/my-waiting-list/:id", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const entry = await waitingListService.cancelMyWaitingList({
      entryId: req.params.id,
      patientId: req.user.patientId,
    });
    return res.json({ data: entry });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
