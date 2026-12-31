import { ImageResponse } from "next/og";
import { person } from "@/content/site";

export const alt = `${person.name}, ${person.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: "radial-gradient(circle at 50% 10%, #dbe58a, #b9cc4c 42%, #ff6b2c 78%, #64294f)", color: "#220a20" }}>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 210, lineHeight: 0.86, letterSpacing: -12, fontWeight: 800 }}>
          <span>{person.firstName}</span>
          <span>{person.lastName}</span>
        </div>
        <div style={{ display: "flex", fontSize: 38, color: "#220a20" }}>Developer: the thing that turns a blank sheet into a picture.</div>
      </div>
    ),
    size,
  );
}
