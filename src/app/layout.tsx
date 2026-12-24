import { AccountHeader } from "./login";
import { publicAccounts } from "../lib/accounts";
import "./style.css";
import "./mentor-size.css";
export const metadata = { title: "Snowball Studio · Curriculum review" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <b>
            <svg width="32" height="32" viewBox="0 0 36 36" aria-hidden="true">
              {[0, 60, 120].map((n) => (
                <path
                  key={n}
                  transform={"rotate(" + n + " 18 18)"}
                  stroke="currentColor"
                  strokeWidth="2.6"
                  fill="none"
                  d="M18 1v34M12 5l6 6 6-6M12 31l6-6 6 6"
                />
              ))}
            </svg>
            Snowball Studio
          </b>
          <AccountHeader allowSignup={publicAccounts()} />
        </header>
        {children}
      </body>
    </html>
  );
}
