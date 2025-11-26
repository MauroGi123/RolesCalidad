import Link from "next/link";
import { ShieldCheck, UserCog } from "lucide-react";
import { Button } from "./ui/button";

const Header = () => {
  return (
    <header className="bg-card border-b shadow-sm">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <Link href="/" className="flex items-center gap-2 text-primary hover:text-primary/80 transition-colors">
            <ShieldCheck className="w-7 h-7" />
            <span className="text-xl font-bold font-headline">
              QWeek Calidad
            </span>
          </Link>
          <nav>
            <Link href="/admin" passHref>
              <Button variant="ghost" size="sm">
                <UserCog className="mr-2 h-4 w-4" />
                Admin
              </Button>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Header;
