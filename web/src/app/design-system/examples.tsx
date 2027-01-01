"use client";

import { useState } from "react";
import { CourierField } from "@/features/admin/next-step";
import { SizePicker } from "@/features/catalog/size-picker";

const sizes = [
  { name: "S", quantity: 4 },
  { name: "M", quantity: 9 },
  { name: "L", quantity: 2 },
  { name: "XL", quantity: 0 },
];

export function CourierExample() {
  const [courier, setCourier] = useState("");
  return <CourierField value={courier} onChange={setCourier} hint="Any other name can be typed" />;
}

export function SizePickerExample() {
  const [size, setSize] = useState<string>();
  return <SizePicker sizes={sizes} value={size} onChange={setSize} />;
}
