import fs from 'node:fs';
import path from 'node:path';
import { TemplateV1Schema } from '../src/core/templates/schema';

const DATA_DIR = path.resolve(process.cwd(), 'src/core/templates/data');
const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith('.json'));

if (files.length < 24) {
  throw new Error(`Expected at least 24 templates, found ${files.length}`);
}

for (const file of files) {
  const raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
  const parsed = TemplateV1Schema.parse(raw);
  if (`${parsed.id}.json` !== file) {
    throw new Error(`Filename mismatch: ${file} vs id ${parsed.id}`);
  }
}

console.log(`Validated ${files.length} template JSON files.`);
