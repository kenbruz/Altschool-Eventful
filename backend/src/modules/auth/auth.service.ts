import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../../config/prisma";
import { env } from "../../config/env";
import { AppError } from "../../utils/errors";

type Role = "CREATOR" | "EVENTEE";

const signToken = (user: { id: string; role: Role }) =>
  jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: "7d" });

// Never send passwordHash back to the client.
const publicUser = (u: { id: string; name: string; email: string; role: Role }) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
});

export async function register(data: { name: string; email: string; password: string; role: Role }) {
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) throw new AppError(409, "Email already registered");

  const passwordHash = await bcrypt.hash(data.password, 10); // 10 = hashing strength
  const user = await prisma.user.create({
    data: { name: data.name, email: data.email, passwordHash, role: data.role },
  });
  return { user: publicUser(user), token: signToken(user) };
}

export async function login(data: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: data.email } });
  // Same message for "no user" and "wrong password" so attackers can't tell which.
  if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
    throw new AppError(401, "Invalid email or password");
  }
  return { user: publicUser(user), token: signToken(user) };
}

export async function getMe(id: string) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new AppError(404, "User not found");
  return publicUser(user);
}
