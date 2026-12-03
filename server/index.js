require("./db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const statuses = ["watching", "completed", "planned"];
const types = ["movie", "anime", "video"];

const express = require("express");
const app = express();
const cors = require("cors");
const pool = require("./db");
const port = 3000;
const corsOptions = {
  origin: "http://localhost:5173",
};

app.use(express.json());
app.use(cors(corsOptions));

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Incorrect token" });
  }
  const signedToken = header.split(" ")[1];
  let payload;
  try {
    payload = jwt.verify(signedToken, process.env.JWT_SECRETS);
    req.user = {
      id: payload.userId,
    };
  } catch (error) {
    res.status(401).json({ error: "Token Bad or expired" });
    console.error(error);
    return;
  }
  next();
}

app.get("/", (req, res) => {
  res.send("Home");
});

app.get("/media", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM media WHERE user_id = $1 ORDER BY id",
      [req.user.id],
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.post("/media", requireAuth, async (req, res) => {
  if (
    !req.body ||
    typeof req.body.title !== "string" ||
    req.body.title.trim() === ""
  ) {
    res.status(400).json({ error: "Invalid title syntax" });
    return;
  }
  if (!types.includes(req.body?.type)) {
    res.status(400).json({ error: "Invalid type entered" });
    return;
  }
  if (!statuses.includes(req.body?.status)) {
    res.status(400).json({ error: "Invalid status entered" });
    return;
  }
  if (
    req.body.description !== undefined &&
    typeof req.body.description !== "string"
  ) {
    res.status(400).json({ error: "Invalid Description syntax" });
    return;
  }
  const newItem = {
    title: req.body.title.trim(),
    status: req.body.status,
    type: req.body.type,
    description: req.body?.description?.trim() ?? "",
  };
  try {
    const result = await pool.query(
      "INSERT INTO media (title, type, status, description, user_id) VALUES ($1, $2, $3, $4, $5) RETURNING *",
      [newItem.title, newItem.type, newItem.status, newItem.description, req.user.id],
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server error" });
  }
});

app.delete("/media/:id", requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid id syntax" });
    return;
  }
  try {
    const result = await pool.query("DELETE FROM media WHERE id = $1 AND user_id = $2", [id, req.user.id]);
    if (result.rowCount === 0) {
      res.status(404).json({ error: "The item doesn't exist" });
      return;
    }
    res.sendStatus(204);
  } catch (error) {
    res.status(500).json({ error: "Internal Server error" });
    console.error(error);
  }
});

app.patch("/media/:id", requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "Invalid id syntax" });
    return;
  }
  if (req.body?.status && !statuses.includes(req.body?.status)) {
    res.status(400).json({ error: "Enter a valid Status" });
    return;
  }
  if (
    req.body?.title !== undefined &&
    (typeof req.body.title !== "string" || req.body.title.trim() === "")
  ) {
    res.status(400).json({ error: "Invalid title syntax" });
    return;
  }
  if (!req.body?.title && !req.body?.status) {
    res.status(400).json({ error: "Enter a title or status" });
    return;
  }
  try {
    const result = await pool.query(
      "UPDATE media SET title = COALESCE($1, title), status = COALESCE($2, status) WHERE id = $3 AND user_id = $4 RETURNING *",
      [req.body.title?.trim() ?? null, req.body.status, id, req.user.id],
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: "Item not found" });
      return;
    }
    res.status(200).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
    console.error(error);
  }
});

app.post("/auth/register", async (req, res) => {
  if (!req.body) {
    res.status(400).json({ error: "Enter email and password" });
    return;
  }
  if (
    typeof req.body.email !== "string" ||
    req.body.email.trim() === "" ||
    !req.body.email.includes("@")
  ) {
    res.status(400).json({ error: "Invalid email syntax" });
    return;
  }
  if (typeof req.body.password !== "string" || !req.body.password?.trim()) {
    res.status(400).json({ error: "Enter a password" });
    return;
  }
  if (req.body.password.length < 8) {
    res.status(400).json({ error: "Password too short" });
    return;
  }
  try {
    const hash_password = await bcrypt.hash(req.body.password, 10);
    const result = await pool.query(
      "INSERT INTO users (email,password_hash) VALUES ($1, $2) RETURNING id, email, created_at",
      [req.body.email?.trim().toLowerCase(), hash_password],
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === "23505") {
      res.status(409).json({ error: "The email is already in use" });
      return;
    }
    res.status(500).json({ error: "Internal server error" });
    console.error(error);
  }
});

app.post("/auth/login", async (req, res) => {
  if (!req.body) {
    res.status(400).json({ error: "Enter email and password" });
    return;
  }
  if (
    typeof req.body.email !== "string" ||
    req.body.email.trim() === "" ||
    !req.body.email.includes("@")
  ) {
    res.status(400).json({ error: "Invalid email syntax" });
    return;
  }
  if (typeof req.body.password !== "string" || !req.body.password?.trim()) {
    res.status(400).json({ error: "Enter a password" });
    return;
  }
  try {
    const result = await pool.query("SELECT * FROM users WHERE email = $1", [
      req.body.email?.trim().toLowerCase(),
    ]);
    const user = result.rows[0];
    if (!user) {
      res.status(401).json({ error: "Incorrect email or password" });
      return;
    }
    if (!(await bcrypt.compare(req.body.password, user.password_hash))) {
      res.status(401).json({ error: "Incorrect email or password" });
      return;
    }
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRETS, {
      expiresIn: "1h",
    });
    res.status(200).json({ token, id: user.id, email: user.email });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
    console.error(error);
  }
});

app.listen(port, () => {
  console.log(`Server running on port 3000`);
});
