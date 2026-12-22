import { lockUserRow } from "../../../src/utils/lockUserRow";

import {
  asPrismaClient,
  createPrismaMock,
  type PrismaMock,
} from "../helpers/prismaMock";

let tx: PrismaMock;

beforeEach(() => {
  tx = createPrismaMock();
});

describe("lockUserRow", () => {
  it("locks the user's row for the rest of the transaction", async () => {
    await lockUserRow(asPrismaClient(tx), 42);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    const [strings, ...values] = tx.$queryRaw.mock.calls[0] as [
      TemplateStringsArray,
      ...unknown[],
    ];
    expect(strings.join("?")).toBe(
      "SELECT id FROM users WHERE id = ? FOR UPDATE",
    );
    expect(values).toEqual([42]);
  });
});
