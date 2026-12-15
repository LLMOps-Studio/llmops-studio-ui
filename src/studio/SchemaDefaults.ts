import type { JsonSchema } from './model';

/** Reads defaults and field shapes from a config JSON Schema. */
export class SchemaDefaults {
  /** The config of a new node: every field that has a default. */
  static of(schema: Record<string, unknown>): Record<string, unknown> {
    const root = schema as JsonSchema;
    const config: Record<string, unknown> = {};
    for (const [name, field] of Object.entries(root.properties ?? {})) {
      if (field.default !== undefined && field.default !== null) config[name] = structuredClone(field.default);
    }
    return config;
  }

  /** Follows a local $ref ("#/$defs/Name") of the root schema. */
  static resolve(field: JsonSchema, root: JsonSchema): JsonSchema {
    if (!field.$ref) return field;
    const name = field.$ref.split('/').pop() ?? '';
    return { ...(root.$defs?.[name] ?? {}), ...field, $ref: undefined };
  }

  /** `X | None` in Pydantic: the X part, and whether null is allowed. */
  static unwrap(field: JsonSchema, root: JsonSchema): { schema: JsonSchema; nullable: boolean } {
    const options = field.anyOf;
    if (!options) return { schema: SchemaDefaults.resolve(field, root), nullable: false };
    const others = options.filter((option) => option.type !== 'null');
    const inner = others.length === 1 ? SchemaDefaults.resolve(others[0], root) : { type: 'object' };
    return { schema: { ...inner, title: field.title, description: field.description, default: field.default }, nullable: others.length < options.length };
  }
}
