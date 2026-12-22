import { Router } from "express";
import jwt from "jsonwebtoken";
import {
  createUser,
  googleAuth,
  login,
} from "../services/user.auth.service.js";

const router = Router();

function createToken(user) {
  if (!process.env.JWT_KEY) {
    throw new Error("JWT_KEY is missing in BACKEND/.env");
  }

  return jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_KEY,
    { expiresIn: "1h" },
  );
}

router.post("/login", async (req, res) => {

  try{
    const { email, password } = req.body;
    if(!email || !password){
      return res.status(400).json({message: "Email and password are required"});
    }
    //now match the user with the db
    const found = await login({ email, password });
    if(!found.success){
      return res.status(401).json({message: "Invalid credentials"});
    }
    /// generate token
    return res.status(200).json({ message: "Login successful", token: createToken(found.user) });
  }catch(err){
    return res.status(500).json({message: "Internal server error", error: err.message});
  }
});

router.post("/signup", async (req, res) => {

  try{
    const { name, email, password } = req.body;
    if(!name || !email || !password){
      return res.status(400).json({message: "Name, email, and password are required"});
    }
    //now check if user already exists
    const found = await login({ email, password });
    if(found.success){
      return res.status(409).json({message: "User already exists"});
    }
    //create user
    const created = await createUser({ name, email, password });
    if(!created.success){
      return res.status(500).json({message: "User creation failed"});
    }
    //token generate
    return res.status(201).json({ message: "User created successfully", token: createToken(created.user) });

  }catch(err){
    return res.status(500).json({message: "Internal server error", error: err.message});
  }
});

router.post("/google", async (req, res) => {
  try {
    const { credential } = req.body;
    const result = await googleAuth(credential);

    if (!result.success) {
      return res.status(401).json({ message: result.message });
    }

    return res.status(200).json({
      message: "Google login successful",
      token: createToken(result.user),
    });
  } catch (error) {
    console.error("Google authentication failed:", error);
    return res.status(401).json({ message: "Google authentication failed" });
  }
});

export default router;
