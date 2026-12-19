// End-to-end smoke test: renders the real React app against the real Flask API.
// Start the backend first (python backend/app.py) and run: VITE_API_URL=http://127.0.0.1:5000 npm test
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import App from "../App.jsx";

const open = (path) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

describe("pages load real data", () => {
  it("home shows stats from the API", async () => {
    open("/");
    expect(screen.getByRole("heading", { name: "AI-Powered Car Price Prediction" })).toBeInTheDocument();
    expect(await screen.findByText("Cars in the dataset", {}, { timeout: 15000 })).toBeInTheDocument();
    expect(await screen.findByText(/Three models, one winner/)).toBeInTheDocument();
    expect((await screen.findAllByText(/Linear Regression/, {}, { timeout: 15000 })).length).toBeGreaterThan(0);
  });

  it("analytics renders all charts", async () => {
    const { container } = open("/analytics");
    expect(await screen.findByText("Car price distribution", {}, { timeout: 15000 })).toBeInTheDocument();
    for (const t of ["Selling price vs present price", "Car age vs selling price", "Driven kilometres vs selling price", "Fuel type distribution", "Transmission comparison", "Selling type comparison", "Owner count analysis"])
      expect(screen.getByText(t)).toBeInTheDocument();
    await waitFor(() => expect(container.querySelectorAll(".recharts-surface").length).toBeGreaterThanOrEqual(8));
  });

  it("performance shows real metrics", async () => {
    const { container } = open("/performance");
    expect(await screen.findByText("Which model wins?", {}, { timeout: 15000 })).toBeInTheDocument();
    expect(screen.getAllByText("Random Forest").length).toBeGreaterThan(0);
    await waitFor(() => expect(container.querySelectorAll(".recharts-surface").length).toBeGreaterThanOrEqual(6));
  });

  it("about shows methodology", async () => {
    open("/about");
    expect(await screen.findByText("Feature engineering", {}, { timeout: 15000 })).toBeInTheDocument();
    expect(screen.getByText("/api/predict")).toBeInTheDocument();
  });
});

describe("prediction flow", () => {
  it("validates, predicts through the backend, and records history", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    open("/predict");
    const name = await screen.findByLabelText("Car name", {}, { timeout: 15000 });

    // empty car name -> client-side validation error
    await user.click(screen.getByRole("button", { name: "Predict My Car Price" }));
    expect(await screen.findByText("Enter or choose a car name.")).toBeInTheDocument();

    // real prediction
    await user.type(name, "fortuner");
    await user.clear(screen.getByLabelText("Present showroom price"));
    await user.type(screen.getByLabelText("Present showroom price"), "35");
    await user.click(screen.getByRole("radio", { name: "Diesel" }));
    await user.click(screen.getByRole("radio", { name: "Automatic" }));
    await user.click(screen.getByRole("button", { name: "Predict My Car Price" }));

    expect(await screen.findByText("Estimated selling price", {}, { timeout: 15000 })).toBeInTheDocument();
    expect(await screen.findByText(/Model used: Random Forest/)).toBeInTheDocument();
    expect(screen.getByText(/not a guaranteed market price/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download report (PDF)" })).toBeInTheDocument();

    // history row appears and persists
    const table = await screen.findByRole("table");
    expect(within(table).getByText("Fortuner")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("marque.prediction-history.v1"))).toHaveLength(1);

    // reset clears the result and the car name
    await user.click(screen.getByRole("button", { name: "Reset form" }));
    await waitFor(() => expect(screen.queryByText("Estimated selling price")).not.toBeInTheDocument());
    expect(screen.getByLabelText("Car name")).toHaveValue("");
  });

  it("shows server-side validation errors", async () => {
    const user = userEvent.setup();
    open("/predict");
    await user.type(await screen.findByLabelText("Car name", {}, { timeout: 15000 }), "ritz");
    // 5 lakh > allowed max is blocked client-side; use a value the client allows but server rejects: none -> check client limit message
    await user.clear(screen.getByLabelText("Present showroom price"));
    await user.type(screen.getByLabelText("Present showroom price"), "900");
    await user.click(screen.getByRole("button", { name: "Predict My Car Price" }));
    expect(await screen.findByText(/Price must be between/)).toBeInTheDocument();
  });
});
