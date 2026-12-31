// Makes a text safe to use inside a database pattern, so "." only finds a dot.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default escapeRegex;
