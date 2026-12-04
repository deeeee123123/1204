import { ownerEmail } from "../data/mock-data.js";

export class MockAuthService {
  constructor(repository) {
    this.repository = repository;
  }

  currentUser() {
    const email = this.repository.getSessionEmail();
    return email ? { uid: "demo-" + email.toLowerCase(), email: email.toLowerCase() } : null;
  }

  signIn(email) {
    const normalized = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      throw new Error("請輸入有效的電子郵件地址。");
    }
    this.repository.setSessionEmail(normalized);
    return { uid: "demo-" + normalized, email: normalized };
  }

  signOut() {
    this.repository.setSessionEmail(null);
  }

  isOwner(email) {
    return String(email || "").toLowerCase() === ownerEmail;
  }

  isAdmin(email) {
    return Boolean(email) && this.repository.getAdminEmails().includes(String(email).toLowerCase());
  }
}
