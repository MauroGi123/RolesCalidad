import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Gamepad2 } from "lucide-react";
import Link from "next/link";

export default function Home() {
  return (
    <div className="flex items-center justify-center h-full">
      <Card className="w-full max-w-md text-center shadow-2xl">
        <CardHeader>
          <div className="mx-auto bg-primary/20 text-primary p-3 rounded-full mb-4">
            <Gamepad2 className="w-10 h-10" />
          </div>
          <CardTitle className="text-3xl font-bold font-headline text-primary">
            ¡Bienvenido a QWeek Roles que impactan a la calidad!
          </CardTitle>
          <CardDescription className="text-muted-foreground pt-2">
            Pon a prueba tu conocimiento sobre los roles que impactan en la calidad. Une cada puesto con su contribución clave. ¡Tu tiempo será cronometrado!
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/jugar" passHref>
            <Button size="lg" className="w-full text-lg">
              Comenzar a Jugar
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
