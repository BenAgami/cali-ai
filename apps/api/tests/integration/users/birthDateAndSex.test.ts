import type { Application } from "express";
import { StatusCodes } from "http-status-codes";

import { API_ERROR_CODES } from "@repo/common";
import type { getPrismaClient } from "@repo/db";

import { RegisterUserBuilder } from "../builders/registerUserBuilder";
import { registerVerifiedUser } from "../helpers/requestSender/authRequests";
import {
  getMyUser,
  patchMyProfile,
} from "../helpers/requestSender/usersRequests";
import {
  setupIntegrationTest,
  teardownIntegrationTest,
} from "../helpers/testSetup";

describe("PATCH /api/users/me with birthDate and sex", () => {
  let app: Application;
  let prisma: ReturnType<typeof getPrismaClient>;
  let token: string;

  beforeAll(async () => {
    ({ app, prisma } = await setupIntegrationTest());
  });

  beforeEach(async () => {
    vi.useFakeTimers({
      toFake: ["Date"],
      now: new Date("2026-06-14T12:00:00.000Z"),
    });
    const response = await registerVerifiedUser(
      app,
      new RegisterUserBuilder().build(),
    );
    token = response.body.data.token;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await teardownIntegrationTest(prisma);
  });

  const getProfile = async () => (await getMyUser(app, token)).body.data;

  it("returns null for both until they are saved", async () => {
    expect(await getProfile()).toMatchObject({ birthDate: null, sex: null });
  });

  it.for([
    ["Pacific/Kiritimati", -840],
    ["Pacific/Pago_Pago", 660],
    ["UTC", 0],
  ] as const)(
    "keeps the date with the API running in %s",
    async ([timeZone, offset]) => {
      vi.stubEnv("TZ", timeZone);
      expect(new Date().getTimezoneOffset()).toBe(offset);
      const saved = { birthDate: "1998-04-23", sex: "FEMALE" };

      const response = await patchMyProfile(app, saved, token);

      expect(response.status).toBe(StatusCodes.OK);
      expect(response.body.data).toMatchObject(saved);
      expect(await getProfile()).toMatchObject(saved);
      const [row] = await prisma.$queryRaw<{ stored: string }[]>`
        SELECT birth_date::text AS stored FROM users
        WHERE uuid = ${response.body.data.uuid}::uuid`;
      expect(row.stored).toBe(saved.birthDate);
    },
  );

  it("clears a saved sex with null and leaves the birth date", async () => {
    await patchMyProfile(app, { birthDate: "1998-04-23", sex: "MALE" }, token);

    const response = await patchMyProfile(app, { sex: null }, token);

    expect(response.status).toBe(StatusCodes.OK);
    expect(await getProfile()).toMatchObject({
      birthDate: "1998-04-23",
      sex: null,
    });
  });

  it("saves nothing from a request with a date below the minimum age", async () => {
    await patchMyProfile(app, { birthDate: "1998-04-23", sex: "MALE" }, token);
    const before = await getProfile();

    const response = await patchMyProfile(
      app,
      { username: "newname", sex: "FEMALE", birthDate: "2010-06-15" },
      token,
    );

    expect(response.status).toBe(StatusCodes.BAD_REQUEST);
    expect(response.body.code).toBe(API_ERROR_CODES.BELOW_MINIMUM_AGE);
    expect(response.body.message).not.toMatch(/\d/);
    expect(await getProfile()).toEqual(before);
  });

  it("accepts the 16th birthday itself", async () => {
    const response = await patchMyProfile(
      app,
      { birthDate: "2010-06-14" },
      token,
    );

    expect(response.status).toBe(StatusCodes.OK);
  });
});
