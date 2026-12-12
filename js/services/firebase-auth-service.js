import { onAuthStateChanged, signInWithPopup, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

const friendlyAuthError = error => {
  if (error?.code === "auth/operation-not-allowed") return "Firebase 尚未啟用 Google 登入。請在 Firebase Authentication 的「登入方式」中啟用 Google。";
  if (error?.code === "auth/unauthorized-domain") return "目前網站網域尚未加入 Firebase Authentication 的授權網域。";
  if (error?.code === "auth/popup-blocked") return "瀏覽器封鎖了 Google 登入視窗，請允許此網站開啟彈出視窗後重試。";
  if (error?.code === "auth/popup-closed-by-user") return "你已關閉 Google 登入視窗，尚未登入。";
  return error?.message || "Google 登入失敗，請稍後再試。";
};

export class FirebaseAuthService {
  constructor(firebaseAuth, googleProvider, repository) {
    this.firebaseAuth = firebaseAuth;
    this.googleProvider = googleProvider;
    this.repository = repository;
    this.user = null;
    this.stateWaiters = [];
    this.ready = new Promise(resolve => { this.resolveReady = resolve; });
    onAuthStateChanged(this.firebaseAuth, user => { void this.applyAuthState(user); });
  }

  async applyAuthState(firebaseUser) {
    this.user = firebaseUser ? {
      uid: firebaseUser.uid,
      email: firebaseUser.email?.toLowerCase() || "",
      displayName: firebaseUser.displayName || "",
      photoURL: firebaseUser.photoURL || ""
    } : null;
    try {
      await this.repository.attachUser(firebaseUser);
    } catch (error) {
      this.repository.connectionError = error;
      this.repository.authStateLoaded = true;
    }
    const uid = this.user?.uid || null;
    for (const waiter of this.stateWaiters.filter(item => item.uid === uid)) waiter.resolve();
    this.stateWaiters = this.stateWaiters.filter(item => item.uid !== uid);
    this.resolveReady?.();
    this.resolveReady = null;
    window.dispatchEvent(new CustomEvent("auth-state-updated"));
  }

  waitFor(uid) {
    if ((this.user?.uid || null) === uid && this.repository.activeUid === uid && this.repository.authStateLoaded) return Promise.resolve();
    return new Promise(resolve => this.stateWaiters.push({ uid, resolve }));
  }

  currentUser() { return this.user; }
  async signIn() {
    try {
      this.googleProvider.setCustomParameters({ prompt: "select_account" });
      const result = await signInWithPopup(this.firebaseAuth, this.googleProvider);
      await this.waitFor(result.user.uid);
      if (this.repository.connectionError) throw this.repository.connectionError;
      return this.currentUser();
    } catch (error) {
      throw new Error(friendlyAuthError(error));
    }
  }
  async signOut() {
    await signOut(this.firebaseAuth);
    await this.waitFor(null);
  }
  isOwner(email) {
    return Boolean(this.user && this.repository.role === "owner" && this.user.email === String(email || "").toLowerCase());
  }
  isAdmin(email) {
    return Boolean(this.user && ["owner", "admin"].includes(this.repository.role) && this.user.email === String(email || "").toLowerCase());
  }
}
