"use client";

import { useState } from "react";
import { SizePicker } from "@/features/catalog/size-picker";

const sizes = [
  { name: "S", quantity: 4 },
  { name: "M", quantity: 9 },
  { name: "L", quantity: 2 },
  { name: "XL", quantity: 0 },
];

export function SizePickerExample() {
  const [size, setSize] = useState<string>();
  return <SizePicker sizes={sizes} value={size} onChange={setSize} />;
}
