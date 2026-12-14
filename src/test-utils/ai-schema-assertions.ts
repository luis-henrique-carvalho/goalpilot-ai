import { Output } from "ai";
import { expect } from "vitest";
import { z } from "zod";

function assertObjectNodesStrict(node: unknown, path = "$"): void {
  if (Array.isArray(node)) {
    node.forEach((item, index) =>
      assertObjectNodesStrict(item, `${path}[${index}]`),
    );
    return;
  }

  if (node === null || typeof node !== "object") {
    return;
  }

  const record = node as Record<string, unknown>;
  if (
    record.type === "object" &&
    record.properties &&
    typeof record.properties === "object"
  ) {
    const propertyKeys = Object.keys(
      record.properties as Record<string, unknown>,
    );
    const requiredKeys = Array.isArray(record.required)
      ? (record.required as string[])
      : [];

    expect(
      requiredKeys.slice().sort(),
      `Expected all properties at ${path} to be in required`,
    ).toEqual(propertyKeys.slice().sort());
    expect(
      record.additionalProperties,
      `Expected additionalProperties: false at ${path}`,
    ).toBe(false);
  }

  for (const [key, value] of Object.entries(record)) {
    assertObjectNodesStrict(value, `${path}.${key}`);
  }
}

/**
 * Verifies a Zod schema generates an OpenAI strict-compatible JSON Schema
 * both directly via `z.toJSONSchema` and through Vercel AI SDK `Output.object`.
 */
export async function assertStrictAiOutputSchema(
  schema: z.ZodTypeAny,
  label = "schema",
): Promise<void> {
  const zodJsonSchema = z.toJSONSchema(schema);
  assertObjectNodesStrict(zodJsonSchema, `${label}:zod`);

  const aiResponseFormat = await Output.object({ schema }).responseFormat;
  expect(aiResponseFormat?.type).toBe("json");
  if (aiResponseFormat?.type === "json") {
    expect(aiResponseFormat.schema).toBeDefined();
    assertObjectNodesStrict(aiResponseFormat.schema, `${label}:ai`);
  }
}
