import { NextResponse } from "next/server";
import { getStudents, addStudent, updateStudent, getSheets, ensureSheetExists, getSpreadsheetId } from "@/lib/google-sheets";
import { auth } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const className = searchParams.get("className");

    let students = await getStudents();
    if (className) {
      students = students.filter((s) => s.className === className);
    }

    return NextResponse.json(students);
  } catch (error) {
    return NextResponse.json({ error: "Gagal mengambil data siswa" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const student = await addStudent(body);
    return NextResponse.json(student, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Gagal menambah siswa" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "ID siswa diperlukan" }, { status: 400 });
    }

    const body = await request.json();
    const student = await updateStudent(id, body);
    return NextResponse.json(student);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Gagal memperbarui siswa" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "ID siswa diperlukan" }, { status: 400 });
    }

    const sheets = await getSheets();
    const spreadsheetId = getSpreadsheetId();
    await ensureSheetExists(sheets, spreadsheetId, "Students");

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: "Students!A2:E",
    });

    const rows = (res.data.values || []) as string[][];
    const rowIndex = rows.findIndex((row: string[]) => row[0] === id);
    if (rowIndex === -1) {
      return NextResponse.json({ error: "Siswa tidak ditemukan" }, { status: 404 });
    }

    const rowNum = rowIndex + 2;
    await sheets.spreadsheets.values.clear({
      spreadsheetId,
      range: `Students!A${rowNum}:E${rowNum}`,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Gagal menghapus siswa" }, { status: 500 });
  }
}
