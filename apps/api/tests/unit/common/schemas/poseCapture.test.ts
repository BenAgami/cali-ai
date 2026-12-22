import {
  captureAcceptedResponseSchema,
  poseCapturePayloadSchema,
} from "@repo/common";

import { makePayload, makeRandom } from "../../helpers/poseCapturePayload";

describe("poseCapturePayloadSchema aspectRatio", () => {
  const payload = makePayload(2, makeRandom(1));

  it("accepts a payload without aspectRatio", () => {
    expect(poseCapturePayloadSchema.safeParse(payload).success).toBe(true);
  });

  it("accepts a sane aspectRatio and rejects out-of-range values", () => {
    expect(
      poseCapturePayloadSchema.safeParse({ ...payload, aspectRatio: 0.5625 })
        .success,
    ).toBe(true);
    expect(
      poseCapturePayloadSchema.safeParse({ ...payload, aspectRatio: 0 })
        .success,
    ).toBe(false);
    expect(
      poseCapturePayloadSchema.safeParse({ ...payload, aspectRatio: 10 })
        .success,
    ).toBe(false);
  });
});

describe("poseCapturePayloadSchema cameraView", () => {
  const payload = makePayload(2, makeRandom(1));

  it("accepts a known view and rejects anything else", () => {
    expect(
      poseCapturePayloadSchema.safeParse({ ...payload, cameraView: "back" })
        .success,
    ).toBe(true);
    expect(
      poseCapturePayloadSchema.safeParse({ ...payload, cameraView: "weird" })
        .success,
    ).toBe(false);
  });
});

describe("captureAcceptedResponseSchema", () => {
  const accepted = { recordedSetId: 1, captureId: 2, jobId: "analysis-x" };

  it.each(["QUEUED", "PROCESSING", "COMPLETED"])(
    "accepts status %s",
    (status) => {
      expect(
        captureAcceptedResponseSchema.safeParse({ ...accepted, status })
          .success,
      ).toBe(true);
    },
  );

  it("rejects an unknown status", () => {
    expect(
      captureAcceptedResponseSchema.safeParse({ ...accepted, status: "DONE" })
        .success,
    ).toBe(false);
  });
});
