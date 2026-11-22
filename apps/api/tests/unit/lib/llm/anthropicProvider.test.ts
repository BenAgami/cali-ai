import Anthropic from "@anthropic-ai/sdk";

import { AnthropicProvider } from "../../../../src/lib/llm/anthropicProvider";
import {
  type FormFeedbackRequest,
  LlmError,
  type WorkoutPlanRequest,
} from "../../../../src/lib/llm/types";

const workoutPlan = {
  name: "Push day",
  note: null,
  exercises: [
    {
      exerciseCode: "push-up",
      sets: 3,
      reps: 10,
      durationSecs: null,
      restSecs: 60,
    },
  ],
};

const formFeedback = {
  summary: "Solid set.",
  positives: [{ text: "Great depth", repNumbers: [1] }],
  corrections: [],
};

const baseRequest = () => ({
  model: "claude-haiku-5-5",
  effort: "low" as const,
  maxTokens: 1000,
  timeoutMs: 5000,
  signal: new AbortController().signal,
  system: "sys",
  userPrompt: "usr",
});

const makeWorkoutPlanRequest = (
  exerciseCodes: [string, ...string[]] = ["push-up", "squat"],
): WorkoutPlanRequest => ({ ...baseRequest(), exerciseCodes });

const makeFormFeedbackRequest = (
  allowedTags: string[] = [],
): FormFeedbackRequest => ({ ...baseRequest(), allowedTags });

const setup = () => {
  const parse = vi.fn();
  const provider = new AnthropicProvider({
    messages: { parse },
  } as unknown as Anthropic);
  return { parse, provider };
};

const okMessage = (
  parsedOutput: unknown,
  overrides: Record<string, unknown> = {},
) => ({
  stop_reason: "end_turn",
  parsed_output: parsedOutput,
  model: "claude-haiku-5-5",
  usage: { input_tokens: 10, output_tokens: 20 },
  ...overrides,
});

const expectCode = async (promise: Promise<unknown>, code: string) => {
  const error: unknown = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(LlmError);
  expect((error as LlmError).code).toBe(code);
  return error as LlmError;
};

const outputSchema = (parse: ReturnType<typeof vi.fn>) => {
  const [params] = parse.mock.calls[0] as [
    { output_config: { format: { schema: unknown } } },
  ];
  return JSON.stringify(params.output_config.format.schema);
};

type MethodCase = {
  method: string;
  resultKey: string;
  output: unknown;
  invoke: (provider: AnthropicProvider) => {
    request: { signal: AbortSignal };
    result: Promise<unknown>;
  };
};

const methodCases: MethodCase[] = [
  {
    method: "generateWorkoutPlan",
    resultKey: "plan",
    output: workoutPlan,
    invoke: (provider) => {
      const request = makeWorkoutPlanRequest();
      return { request, result: provider.generateWorkoutPlan(request) };
    },
  },
  {
    method: "generateFormFeedback",
    resultKey: "feedback",
    output: formFeedback,
    invoke: (provider) => {
      const request = makeFormFeedbackRequest();
      return { request, result: provider.generateFormFeedback(request) };
    },
  },
];

const headers = new Headers();

describe("AnthropicProvider", () => {
  describe.for(methodCases)("$method", ({ resultKey, output, invoke }) => {
    it("returns the parsed output, model and usage", async () => {
      const { parse, provider } = setup();
      parse.mockResolvedValue(okMessage(output));

      await expect(invoke(provider).result).resolves.toEqual({
        [resultKey]: output,
        model: "claude-haiku-5-5",
        usage: { inputTokens: 10, outputTokens: 20 },
      });
    });

    it("passes request params and disables SDK retries", async () => {
      const { parse, provider } = setup();
      parse.mockResolvedValue(okMessage(output));

      const { request, result } = invoke(provider);
      await result;

      const [params, options] = parse.mock.calls[0] as [
        Record<string, unknown>,
        Record<string, unknown>,
      ];
      expect(params).toMatchObject({
        model: "claude-haiku-5-5",
        max_tokens: 1000,
        system: "sys",
        messages: [{ role: "user", content: "usr" }],
        output_config: { effort: "low" },
      });
      expect(params).not.toHaveProperty("thinking");
      expect(
        (params.output_config as Record<string, unknown>).format,
      ).toBeDefined();
      expect(options).toEqual({
        signal: request.signal,
        timeout: 5000,
        maxRetries: 0,
      });
    });

    it.for([
      ["a refusal", "REFUSAL", { stop_reason: "refusal" }],
      ["max_tokens", "INVALID_OUTPUT", { stop_reason: "max_tokens" }],
      ["null parsed_output", "INVALID_OUTPUT", { parsed_output: null }],
    ] as const)("maps %s to %s", async ([, code, overrides]) => {
      const { parse, provider } = setup();
      parse.mockResolvedValue(okMessage(output, overrides));

      await expectCode(invoke(provider).result, code);
    });

    it.for([
      [
        "a 429 rate limit",
        "RATE_LIMITED",
        () => new Anthropic.RateLimitError(429, {}, "slow down", headers),
      ],
      [
        "a connection timeout",
        "TIMEOUT",
        () => new Anthropic.APIConnectionTimeoutError(),
      ],
      ["an SDK user abort", "TIMEOUT", () => new Anthropic.APIUserAbortError()],
      [
        "a plain AbortError",
        "TIMEOUT",
        () => Object.assign(new Error("aborted"), { name: "AbortError" }),
      ],
      [
        "a 500 server error",
        "UNAVAILABLE",
        () => new Anthropic.InternalServerError(500, {}, "boom", headers),
      ],
      [
        "a 529 overload",
        "UNAVAILABLE",
        () => new Anthropic.APIError(529, {}, "overloaded", headers),
      ],
      [
        "a 401 auth error",
        "UNAVAILABLE",
        () => new Anthropic.AuthenticationError(401, {}, "bad key", headers),
      ],
      [
        "a non-API error",
        "INVALID_OUTPUT",
        () => new Error("zod parse failure"),
      ],
    ] as const)("maps %s to %s", async ([, code, makeError]) => {
      const { parse, provider } = setup();
      const cause = makeError();
      parse.mockRejectedValue(cause);

      const error = await expectCode(invoke(provider).result, code);
      expect(error.cause).toBe(cause);
    });
  });

  describe("generateWorkoutPlan output schema", () => {
    it("restricts exerciseCode to an enum of the requested codes", async () => {
      const { parse, provider } = setup();
      parse.mockResolvedValue(okMessage(workoutPlan));

      await provider.generateWorkoutPlan(
        makeWorkoutPlanRequest(["push-up", "squat"]),
      );

      expect(outputSchema(parse)).toContain(
        'enum: [\\"push-up\\",\\"squat\\"]',
      );
    });
  });

  describe("generateFormFeedback output schema", () => {
    it("restricts errorTag to an enum of the allowed tags", async () => {
      const { parse, provider } = setup();
      parse.mockResolvedValue(okMessage(formFeedback));

      await provider.generateFormFeedback(
        makeFormFeedbackRequest(["PU_HIP_SAG"]),
      );

      expect(outputSchema(parse)).toContain('enum: [\\"PU_HIP_SAG\\"]');
    });

    it("uses a plain string errorTag when there are no allowed tags", async () => {
      const { parse, provider } = setup();
      parse.mockResolvedValue(okMessage(formFeedback));

      await provider.generateFormFeedback(makeFormFeedbackRequest([]));

      expect(outputSchema(parse)).not.toContain("enum:");
    });
  });
});
