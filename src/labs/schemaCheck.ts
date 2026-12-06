import type { SchemaField } from './types';

export interface SchemaCheck {
  present: number;
  total: number;
  /** Fields whose value breaks the type or the allowed values. */
  wrong: string[];
}

/** Compares an extraction with the schema the user built. */
export class SchemaChecker {
  constructor(private readonly fields: SchemaField[]) {}

  check(data: Record<string, unknown>): SchemaCheck {
    const wrong: string[] = [];
    let present = 0;
    for (const field of this.fields) {
      const value = data[field.name];
      if (value === null || value === undefined || value === '') {
        if (field.required) wrong.push(field.name);
        continue;
      }
      present += 1;
      if (!this.fits(field, value)) wrong.push(field.name);
    }
    return { present, total: this.fields.length, wrong };
  }

  private fits(field: SchemaField, value: unknown): boolean {
    switch (field.type) {
      case 'enum':
        return (field.enum_values ?? []).includes(String(value));
      case 'integer':
        return Number.isInteger(value);
      case 'number':
        return typeof value === 'number';
      case 'boolean':
        return typeof value === 'boolean';
      case 'array':
        return Array.isArray(value);
      default:
        return typeof value === 'string';
    }
  }
}
