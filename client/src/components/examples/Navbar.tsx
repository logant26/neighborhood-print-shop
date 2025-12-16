import { ThemeProvider } from "@/lib/theme";
import Navbar from "../Navbar";

export default function NavbarExample() {
  return (
    <ThemeProvider>
      <Navbar cartItemCount={3} isAuthenticated={false} onCartClick={() => console.log("Cart clicked")} />
    </ThemeProvider>
  );
}
