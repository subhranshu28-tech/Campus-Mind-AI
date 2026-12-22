import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/api", () => {
  const api = {
    get: vi.fn(),
    getAll: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };
  return { default: api };
});

import api from "../services/api";
import RecordedLectures from "../pages/RecordedLectures";

const lecture = {
  id: 11,
  title: "Pointers and arrays",
  description: "Introductory recording",
  subject: 3,
  subject_name: "Programming",
  subject_code: "CS101",
  semester: 4,
  semester_label: "BSC · Semester 1 · 2026-2027",
  section: 5,
  section_name: "A",
  video_id: "dQw4w9WgXcQ",
  embed_url: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
  created_by_id: 2,
  created_by_name: "Dr Rao",
  created_at: "2026-12-01T10:00:00Z",
};

const subjectOption = { id: 3, code: "CS101", name: "Programming" };

function mockGetAll() {
  api.getAll.mockImplementation((url) => {
    if (url === "/recorded-lectures/") return Promise.resolve([lecture]);
    if (url === "/recorded-lectures/subjects/") return Promise.resolve([subjectOption]);
    if (url === "/subjects/") return Promise.resolve([{ ...subjectOption, semester: 4 }]);
    if (url === "/semesters/") {
      return Promise.resolve([{ id: 4, course_name: "Computer Science", number: 1, academic_year_name: "2026-2027" }]);
    }
    if (url === "/sections/") return Promise.resolve([{ id: 5, semester: 4, name: "A" }]);
    return Promise.resolve([]);
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetAll();
  api.post.mockResolvedValue({ data: { id: 12 } });
  api.patch.mockResolvedValue({ data: lecture });
  api.delete.mockResolvedValue({ data: {} });
});

describe("RecordedLectures", () => {
  it("plays a lecture in an embedded player without showing the URL or share controls", async () => {
    render(<RecordedLectures user={{ role: "student", id: 9 }} canManage={false} />);

    expect(await screen.findByText("Pointers and arrays")).toBeInTheDocument();
    const frame = screen.getByTitle("Pointers and arrays");
    expect(frame).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0");
    expect(screen.queryByRole("button", { name: /add lecture/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /share|copy link/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/youtube\.com\/watch/i)).not.toBeInTheDocument();
  });

  it("lets a teacher add a lecture with title, description, subject, class, section and URL", async () => {
    const user = userEvent.setup();
    render(<RecordedLectures user={{ role: "faculty", id: 2 }} canManage />);

    await screen.findByText("Pointers and arrays");
    await user.click(screen.getByRole("button", { name: /add lecture/i }));
    await user.type(screen.getByLabelText(/title/i), "Graphs");
    await user.type(screen.getByLabelText(/description/i), "BFS and DFS");
    await user.selectOptions(screen.getByLabelText(/^class/i), "4");
    await waitFor(() => expect(screen.getByLabelText(/^subject/i)).not.toBeDisabled());
    await user.selectOptions(screen.getByLabelText(/^subject/i), "3");
    await user.selectOptions(screen.getByLabelText(/^section/i), "5");
    await user.type(screen.getByLabelText(/youtube video url/i), "https://youtu.be/abcdefghijk");
    const submitButtons = screen.getAllByRole("button", { name: /^add lecture$/i });
    await user.click(submitButtons[submitButtons.length - 1]);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/recorded-lectures/", {
        title: "Graphs",
        description: "BFS and DFS",
        subject: 3,
        semester: 4,
        section: 5,
        youtube_url: "https://youtu.be/abcdefghijk",
      });
    });
  });

  it("sends search and subject filters to the API", async () => {
    const user = userEvent.setup();
    render(<RecordedLectures user={{ role: "student", id: 9 }} canManage={false} />);

    await screen.findByText("Pointers and arrays");
    await user.type(screen.getByLabelText(/search recorded lectures/i), "pointers");
    await waitFor(() => {
      expect(api.getAll).toHaveBeenCalledWith(
        "/recorded-lectures/",
        expect.objectContaining({ params: expect.objectContaining({ search: "pointers" }) }),
      );
    });

    await user.selectOptions(screen.getByLabelText(/filter lectures by subject/i), "3");
    await waitFor(() => {
      expect(api.getAll).toHaveBeenCalledWith(
        "/recorded-lectures/",
        expect.objectContaining({ params: expect.objectContaining({ subject: "3" }) }),
      );
    });
  });

  it("lets an admin delete a lecture", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<RecordedLectures user={{ role: "college_admin", id: 1 }} canManage />);

    await screen.findByText("Pointers and arrays");
    await user.click(screen.getByRole("button", { name: /delete pointers and arrays/i }));

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith("/recorded-lectures/11/");
    });
  });
});
