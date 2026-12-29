import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "./status-badge";

describe("StatusBadge", () => {
  it("renders human labels for expiry statuses rather than raw enums", () => {
    const { rerender } = render(<StatusBadge kind="expiry" status="EXPIRING_SOON" />);
    expect(screen.getByText("Expires soon")).toBeInTheDocument();
    rerender(<StatusBadge kind="expiry" status="SAFE" />);
    expect(screen.getByText("Within recorded expiry")).toBeInTheDocument();
    rerender(<StatusBadge kind="expiry" status="UNKNOWN" />);
    expect(screen.getByText("Expiry missing")).toBeInTheDocument();
  });

  it("distinguishes collection stages, including handover vs verified disposal", () => {
    const { rerender } = render(<StatusBadge kind="collection" status="COLLECTED" />);
    expect(screen.getByText("Collected — handover confirmed")).toBeInTheDocument();
    rerender(<StatusBadge kind="collection" status="OUTCOME_VERIFIED" />);
    expect(screen.getByText("Final outcome verified")).toBeInTheDocument();
  });

  it("renders order and verification labels", () => {
    render(
      <>
        <StatusBadge kind="order" status="AWAITING_PRESCRIPTION_REVIEW" />
        <StatusBadge kind="verification" status="PENDING" />
      </>,
    );
    expect(screen.getByText("Awaiting prescription review")).toBeInTheDocument();
    expect(screen.getByText("Pending verification")).toBeInTheDocument();
  });

  it("falls back to a readable label for unknown statuses", () => {
    render(<StatusBadge kind="order" status="SOME_NEW_STATUS" />);
    expect(screen.getByText("some new status")).toBeInTheDocument();
  });
});
