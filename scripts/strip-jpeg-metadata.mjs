#!/usr/bin/env node
/**
 * Removes location and camera metadata from JPEG photos, with no dependencies.
 *
 *   node scripts/strip-jpeg-metadata.mjs <folder-or-files...> [--out <folder>]
 *
 * Cleaned copies go to `<input folder>/clean/` (or --out). The originals are
 * never modified.
 *
 * Kept: the pixels (entropy-coded data is copied byte for byte), the JFIF header,
 * the ICC colour profile, the Adobe colour marker, and the image's rotation
 * (Orientation), which is rewritten as a minimal Exif block. Without it, phone
 * photos would display sideways.
 *
 * Removed: Exif (GPS, camera, dates, thumbnail), XMP, IPTC/Photoshop, comments,
 * other APPn markers (including multi-picture/HDR gain-map data and any content
 * credentials), and every byte after the end of the main image (Pixel and Samsung
 * HDR photos append a second JPEG there).
 *
 * Only JPEG is handled. Other formats are reported and skipped.
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;

function orientationOf(exif) {
	// exif = bytes after the "Exif\0\0" prefix, i.e. a TIFF structure
	if (exif.length < 8) return 1;
	const little = exif[0] === 0x49 && exif[1] === 0x49;
	if (!little && !(exif[0] === 0x4d && exif[1] === 0x4d)) return 1;
	const u16 = (o) => (little ? exif.readUInt16LE(o) : exif.readUInt16BE(o));
	const u32 = (o) => (little ? exif.readUInt32LE(o) : exif.readUInt32BE(o));
	try {
		const ifd = u32(4);
		const count = u16(ifd);
		for (let i = 0; i < count; i++) {
			const e = ifd + 2 + i * 12;
			if (u16(e) === 0x0112) {
				const v = u16(e + 8);
				return v >= 1 && v <= 8 ? v : 1;
			}
		}
	} catch {
		/* unreadable Exif: treat as upright */
	}
	return 1;
}

function orientationSegment(orientation) {
	// APP1 "Exif\0\0" + big-endian TIFF with a single Orientation entry
	const tiff = Buffer.from([
		0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // header, IFD0 at 8
		0x00, 0x01, // one entry
		0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, // tag 0x0112, SHORT, count 1
		0x00, orientation, 0x00, 0x00, // value
		0x00, 0x00, 0x00, 0x00, // no next IFD
	]);
	const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
	const head = Buffer.from([0xff, 0xe1, 0, 0]);
	head.writeUInt16BE(body.length + 2, 2);
	return Buffer.concat([head, body]);
}

function keepSegment(marker, payload) {
	if (marker === 0xe0) return true; // JFIF
	if (marker === 0xe2) return payload.subarray(0, 12).toString("latin1") === "ICC_PROFILE\0";
	if (marker === 0xee) return payload.subarray(0, 5).toString("latin1") === "Adobe";
	if (marker >= 0xe1 && marker <= 0xef) return false; // every other APPn
	if (marker === 0xfe) return false; // comment
	return true; // DQT, DHT, DRI, SOFn, ... everything structural
}

export function stripJpeg(input) {
	if (input[0] !== 0xff || input[1] !== SOI) throw new Error("not a JPEG");
	const kept = []; // header segments we keep, in order (the SOS header is last)
	let orientation = 1;
	let removed = 0;
	let pos = 2;

	// Header segments up to and including the first SOS header
	for (;;) {
		if (pos + 4 > input.length) throw new Error("truncated JPEG");
		if (input[pos] !== 0xff) throw new Error(`bad marker at ${pos}`);
		const marker = input[pos + 1];
		if (marker === 0xff) { pos++; continue; } // fill byte
		const length = input.readUInt16BE(pos + 2);
		const payload = input.subarray(pos + 4, pos + 2 + length);
		if (marker === 0xe1 && payload.subarray(0, 6).toString("latin1") === "Exif\0\0" && orientation === 1) {
			orientation = orientationOf(payload.subarray(6));
		}
		let segment = input.subarray(pos, pos + 2 + length);
		if (marker === 0xe0 && payload.subarray(0, 5).toString("latin1") === "JFIF\0" && length > 16) {
			// Some phones append extra bytes (e.g. "AMPF") to the JFIF header. Keep the
			// standard 16-byte form: "JFIF\0", version, units, density, no thumbnail.
			const jfif = Buffer.concat([Buffer.from([0xff, 0xe0, 0x00, 0x10]), payload.subarray(0, 14)]);
			jfif[jfif.length - 2] = 0; // thumbnail width
			jfif[jfif.length - 1] = 0; // thumbnail height
			removed += segment.length - jfif.length;
			segment = jfif;
		}
		if (keepSegment(marker, payload)) kept.push({ marker, segment });
		else removed += segment.length;
		pos += 2 + length;
		if (marker === SOS) break;
	}

	// Entropy-coded data. Progressive files have more segments and scans before EOI;
	// keep the structural ones, drop anything else. Copy scan bytes untouched.
	const body = [];
	let copyFrom = pos;
	let i = pos;
	let end = -1;
	while (i < input.length - 1) {
		if (input[i] !== 0xff) { i++; continue; }
		const m = input[i + 1];
		if (m === 0x00 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
		if (m === 0xff) { i++; continue; }
		if (m === EOI) { end = i + 2; break; }
		const length = input.readUInt16BE(i + 2);
		const segment = input.subarray(i, i + 2 + length);
		if (!keepSegment(m, segment.subarray(4))) {
			body.push(input.subarray(copyFrom, i));
			removed += segment.length;
			copyFrom = i + 2 + length;
		}
		i += 2 + length;
	}
	if (end < 0) throw new Error("no end-of-image marker");
	body.push(input.subarray(copyFrom, end));
	removed += input.length - end; // trailing data after the image (e.g. HDR gain map)

	// Rebuild: SOI, JFIF (if any), minimal Exif (rotation only), then the rest
	const head = [Buffer.from([0xff, SOI])];
	const rest = [];
	for (const { marker, segment } of kept) (marker === 0xe0 && !rest.length && head.length === 1 ? head : rest).push(segment);
	if (orientation !== 1) head.push(orientationSegment(orientation));
	return { data: Buffer.concat([...head, ...rest, ...body]), removed, orientation };
}

function collect(paths) {
	const files = [];
	for (const p of paths) {
		const abs = resolve(p);
		if (statSync(abs).isDirectory()) {
			for (const name of readdirSync(abs).sort()) {
				const f = join(abs, name);
				if (statSync(f).isFile() && !name.startsWith(".")) files.push(f);
			}
		} else files.push(abs);
	}
	return files;
}

if (import.meta.url === `file://${process.argv[1]}`) {
	const args = process.argv.slice(2);
	const o = args.indexOf("--out");
	const outDir = o >= 0 ? resolve(args.splice(o, 2)[1]) : null;
	if (!args.length) {
		console.error("usage: node scripts/strip-jpeg-metadata.mjs <folder-or-files...> [--out <folder>]");
		process.exit(2);
	}
	let failed = 0;
	for (const file of collect(args)) {
		const target = join(outDir ?? join(dirname(file), "clean"), basename(file));
		try {
			const source = readFileSync(file);
			const { data, removed, orientation } = stripJpeg(source);
			mkdirSync(dirname(target), { recursive: true });
			writeFileSync(target, data);
			console.log(`cleaned  ${basename(file)}: ${source.length} -> ${data.length} bytes (removed ${removed}, orientation ${orientation})`);
		} catch (e) {
			failed++;
			console.log(`skipped  ${basename(file)}: ${e.message}`);
		}
	}
	console.log(`\nOriginals are untouched. Cleaned copies are in ${outDir ?? "<folder>/clean"}.`);
	process.exit(failed ? 1 : 0);
}
