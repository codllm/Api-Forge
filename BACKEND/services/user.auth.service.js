import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { sql } from "../database/db.js";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

export async function login({ email, password }) {

  if(!email || !password){
    return {success: false, message: "Email and password are required"};
  }
  const users = await sql`
    SELECT id, email, password_hash
    FROM users
    WHERE email = ${email}
    LIMIT 1
  `;

  const user = users[0];
  if (!user) {
    return {success: false, message: "Invalid credentials"};
  }

  // compare() checks the plaintext password against the stored bcrypt hash.
  // Never compare the hash directly with the plaintext password.
  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    return {success: false, message: "Invalid credentials"};
  }

  return {
    success: true,
    message: "Login successful",
    user: { id: user.id, email: user.email },
  };
}
////
export async function createUser({ name, email, password }) {

  if(!name || !email || !password){
    return {success: false, message: "Name, email, and password are required"};
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const existingUser = await sql `select email from users where email = ${email}`;
  if(existingUser.length > 0){
    return {success: false, message: "User already exists"};
  }

  const created = await sql`
    INSERT INTO users (name, email, password_hash)
    VALUES (${name}, ${email}, ${hashedPassword})
    RETURNING id, name, email
  `;

  if(!created || created.length === 0){
    return {success: false, message: "User creation failed"};
  }
  return {
    success: true,
    message: "User created successfully",
    user: { id: created[0].id, name: created[0].name, email: created[0].email },
  };
}

export async function googleAuth(credential) {
  if (!credential || !process.env.GOOGLE_CLIENT_ID) {
    return { success: false, message: "Google authentication is not configured" };
  }

  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();

  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    return { success: false, message: "Invalid Google account" };
  }

  const existingUsers = await sql`
    SELECT id, email
    FROM users
    WHERE email = ${payload.email}
    LIMIT 1
  `;

  if (existingUsers[0]) {
    return {
      success: true,
      user: { id: existingUsers[0].id, email: existingUsers[0].email },
    };
  }

  // Google users do not use a password. Store an unusable random hash because
  // the current users table requires the password_hash column.
  const unusablePasswordHash = await bcrypt.hash(randomUUID(), 12);
  const createdUsers = await sql`
    INSERT INTO users (name, email, password_hash)
    VALUES (${payload.name || payload.email.split("@")[0]}, ${payload.email}, ${unusablePasswordHash})
    RETURNING id, name, email
  `;

  return {
    success: true,
    user: { id: createdUsers[0].id, name: createdUsers[0].name, email: createdUsers[0].email },
  };
}
