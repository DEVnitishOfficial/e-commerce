// Writes the types in src/apiTypes.ts as plain TypeScript for the website, which then needs nothing from the server.
// Everything is written as it arrives there: JSON turns dates and ids into text.
// With --check it writes nothing, and fails when the website's file is out of date.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const pathOf = (file: string) => fileURLToPath(new URL(file, import.meta.url));
const SOURCE = pathOf("../src/apiTypes.ts");
const TARGET = pathOf("../../web/src/lib/api/types.ts");
const { TypeFlags } = ts;

const { config } = ts.readConfigFile(pathOf("../tsconfig.json"), ts.sys.readFile);
const { options } = ts.convertCompilerOptionsFromJson(config.compilerOptions, pathOf(".."));
const program = ts.createProgram([SOURCE], options);
const checker = program.getTypeChecker();
const source = program.getSourceFile(SOURCE);
const module = source && checker.getSymbolAtLocation(source);
if (!source || !module) throw new Error(`Cannot read ${SOURCE}`);

const exported = checker.getExportsOfModule(module).map((symbol) => {
  const original = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  return { name: symbol.name, symbol: original, type: checker.getDeclaredTypeOfSymbol(original) };
});

const membersOf = (type: ts.Type) => (type.isUnion() ? type.types : [type]);
const byText = (a: string, b: string) => (a < b ? -1 : 1);
const isMissing = (type: ts.Type) => Boolean(type.flags & TypeFlags.Undefined);
const named = new Map(exported.map(({ name, type }) => [type, name]));
// "OrderStatus | null" reaches us as one long list, so these names are looked up by their members.
const choices = [
  { name: "boolean", type: checker.getBooleanType() },
  ...exported.filter(({ type }) => type.isUnion() && type.types.every((member) => member.isLiteral())),
].map(({ name, type }) => ({ name, members: membersOf(type) }));

const indent = (depth: number) => "  ".repeat(depth);

const commentOf = (symbol: ts.Symbol, depth: number) => {
  const text = ts.displayPartsToString(symbol.getDocumentationComment(checker)).replaceAll(/\s*\n\s*/g, " ");
  return text && `${indent(depth)}/** ${text} */\n`;
};

// TypeScript has no fixed order for these. Sorted, the file changes only when the API does.
const writeChoices = (types: ts.Type[], depth: number, where: string) =>
  types.map((type) => write(type, depth, where)).sort(byText).join(" | ");

const writeUnion = (type: ts.UnionType, depth: number, where: string) => {
  let rest = type.types.filter((member) => !isMissing(member));
  const names: string[] = [];
  for (const { name, members } of choices) {
    if (!members.every((member) => rest.includes(member))) continue;
    names.push(name);
    rest = rest.filter((member) => !members.includes(member));
  }
  const isNull = (member: ts.Type) => Boolean(member.flags & TypeFlags.Null);
  const literals = rest.filter((member) => member.isLiteral());
  const others = rest.filter((member) => !member.isLiteral() && !isNull(member));
  const texts = [
    writeChoices(literals, depth, where),
    ...others.map((member) => write(member, depth, where)),
    ...names,
    rest.some(isNull) ? "null" : "",
  ];
  return [...new Set(texts.filter(Boolean))].join(" | ");
};

const writeObject = (type: ts.Type, depth: number, where: string) => {
  const properties = [...checker.getPropertiesOfType(type)];
  // Made by Record, from choices that have no fixed order either.
  const isRecord = Boolean((type as ts.ObjectType).objectFlags & ts.ObjectFlags.Mapped);
  if (isRecord) properties.sort((a, b) => byText(a.name, b.name));
  const lines = properties.map((property) => {
    const value = checker.getTypeOfSymbol(property);
    const path = `${where}.${property.name}`;
    const isOptional = Boolean(property.flags & ts.SymbolFlags.Optional) || membersOf(value).some(isMissing);
    const text = isMissing(value) ? "undefined" : write(value, depth + 1, path);
    return `${commentOf(property, depth + 1)}${indent(depth + 1)}${property.name}${isOptional ? "?" : ""}: ${text};\n`;
  });
  if (!lines.length) throw new Error(`${where} has no known fields`);
  return `{\n${lines.join("")}${indent(depth)}}`;
};

// "isTop" is the definition of a name itself, which cannot be that same name.
const write = (type: ts.Type, depth: number, where: string, isTop = false): string => {
  const name = named.get(type);
  if (name && !isTop) return name;
  if (type.flags & (TypeFlags.String | TypeFlags.Number | TypeFlags.Boolean | TypeFlags.Null)) {
    return checker.typeToString(type);
  }
  if (type.isStringLiteral() || type.isNumberLiteral()) return JSON.stringify(type.value);
  if (type.flags & TypeFlags.TypeParameter) return type.symbol.name;
  if (type.isUnion()) {
    if (!isTop || !type.types.every((member) => member.isLiteral())) return writeUnion(type, depth, where);
    return writeChoices(type.types, depth, where);
  }
  // Dates and ids say themselves what they become in JSON.
  const toJson = type.getProperty("toJSON");
  const [jsonCall] = toJson ? checker.getTypeOfSymbol(toJson).getCallSignatures() : [];
  if (jsonCall) return write(jsonCall.getReturnType(), depth, where);
  if (checker.isArrayType(type)) {
    const [item] = checker.getTypeArguments(type as ts.TypeReference);
    if (!item) throw new Error(`${where} is a list of nothing`);
    const text = write(item, depth, where);
    return text.includes("|") && !text.startsWith("{") ? `(${text})[]` : `${text}[]`;
  }
  const isPlain = Boolean(type.flags & (TypeFlags.Object | TypeFlags.Intersection)) && !type.getCallSignatures().length;
  // Such as "any" or a whole database document. Neither may reach the website without anyone noticing.
  if (!isPlain || !isOurs(type)) throw new Error(`${where} has a type that JSON cannot carry: ${checker.typeToString(type)}`);
  return writeObject(type, depth, where);
};

// Objects from a library have methods. Ours, and the results of database queries, have only data.
const isOurs = (type: ts.Type) =>
  checker.getPropertiesOfType(type).every((property) => !checker.getTypeOfSymbol(property).getCallSignatures().length);

const definitions = exported.map(({ name, symbol, type }) => {
  const declaration = symbol.declarations?.find(ts.isTypeAliasDeclaration);
  const parameters = declaration?.typeParameters?.map((parameter) => parameter.name.text).join(", ");
  return `${commentOf(symbol, 0)}export type ${name}${parameters ? `<${parameters}>` : ""} = ${write(type, 0, name, true)};\n`;
});
const text = `// Written by "npm run api-types" in server/. Do not change it here: it follows the API's own code.\n\n${definitions.join("\n")}`;

if (process.argv.includes("--check")) {
  const current = readFileSync(TARGET, "utf8").replaceAll("\r\n", "\n");
  if (current !== text) {
    console.error("The website's types are out of date. Run this in server/: npm run api-types");
    process.exit(1);
  }
} else {
  writeFileSync(TARGET, text);
}
