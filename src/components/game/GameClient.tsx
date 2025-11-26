"use client";

import { useState, useEffect, useMemo } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { gameData } from "@/lib/game-data";
import type { Role, GameResult } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import Image from "next/image";
import { CheckCircle, XCircle, Trophy, PartyPopper } from "lucide-react";
import { placeholderImages } from "@/lib/placeholder-images";

// Helper to shuffle array
const shuffleArray = <T,>(array: T[]): T[] => {
  return [...array].sort(() => Math.random() - 0.5);
};

// Form schema
const formSchema = z.object({
  name: z.string().min(2, "El nombre es requerido."),
  surname: z.string().min(2, "El apellido es requerido."),
});

type UserInfo = z.infer<typeof formSchema>;

type GameState = "userInfo" | "playing" | "round-over" | "game-over";

const ROUNDS = 3;
const ROLES_PER_ROUND = 3;
const TOTAL_ROLES_IN_GAME = ROUNDS * ROLES_PER_ROUND;

export default function GameClient() {
  const [gameState, setGameState] = useState<GameState>("userInfo");
  const [user, setUser] = useState<UserInfo | null>(null);
  const [gameRoles, setGameRoles] = useState<Role[]>([]);
  const [currentRound, setCurrentRound] = useState(0);
  const [score, setScore] = useState(0);
  const [selections, setSelections] = useState<Record<string, string | null>>({});
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const { toast } = useToast();

  const form = useForm<UserInfo>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", surname: "" },
  });

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const startNewGame = (userData: UserInfo) => {
    const allPlayersStr = localStorage.getItem("calidad_match_players");
    const allPlayers: UserInfo[] = allPlayersStr ? JSON.parse(allPlayersStr) : [];
    const playerIdentifier = `${userData.name.trim().toLowerCase()}-${userData.surname.trim().toLowerCase()}`;
    
    if (allPlayers.some(p => `${p.name.trim().toLowerCase()}-${p.surname.trim().toLowerCase()}` === playerIdentifier)) {
      toast({
        title: "Ya has jugado",
        description: "Cada persona solo puede jugar una vez. ¡Gracias por participar!",
        variant: "destructive",
      });
      return;
    }

    allPlayers.push(userData);
    localStorage.setItem("calidad_match_players", JSON.stringify(allPlayers));
    
    setUser(userData);
    setGameRoles(shuffleArray(gameData).slice(0, TOTAL_ROLES_IN_GAME));
    setCurrentRound(0);
    setScore(0);
    setSelections({});
    setSelectedRole(null);
    setGameState("playing");
  };

  const currentRoundRoles = useMemo(() => {
    const start = currentRound * ROLES_PER_ROUND;
    const end = start + ROLES_PER_ROUND;
    return gameRoles.slice(start, end);
  }, [currentRound, gameRoles]);

  const shuffledContributions = useMemo(() => {
    return shuffleArray(currentRoundRoles);
  }, [currentRoundRoles]);

  const handleSelectRole = (roleId: string) => {
    if (Object.values(selections).includes(roleId)) return;
    if (selections[roleId]) { // unselect
        const newSelections = {...selections};
        delete newSelections[roleId];
        setSelections(newSelections);
        setSelectedRole(null);
        return;
    }

    if (selectedRole) {
      // This case should not happen with current UI logic but as a safeguard
      setSelectedRole(roleId);
    } else {
      setSelectedRole(roleId);
    }
  };

  const handleSelectContribution = (roleId: string) => {
    if (!selectedRole) return;
    if (Object.values(selections).includes(roleId)) return;

    setSelections(prev => ({ ...prev, [selectedRole]: roleId }));
    setSelectedRole(null);
  };

  const checkAnswers = () => {
    let roundScore = 0;
    Object.entries(selections).forEach(([roleId, contributionId]) => {
      if (roleId === contributionId) {
        roundScore += 10;
      }
    });
    setScore(prev => prev + roundScore);
    setGameState("round-over");
  };

  const nextRound = () => {
    if (currentRound < ROUNDS - 1) {
      setCurrentRound(prev => prev + 1);
      setSelections({});
      setSelectedRole(null);
      setGameState("playing");
    } else {
        setGameState("game-over");
        if(user) {
            const resultsStr = localStorage.getItem("calidad_match_results");
            const results: GameResult[] = resultsStr ? JSON.parse(resultsStr) : [];
            const finalScore = score; // capture score before it updates
            const newResult: GameResult = {
                name: user.name,
                surname: user.surname,
                score: finalScore,
                timestamp: Date.now()
            };
            results.push(newResult);
            localStorage.setItem("calidad_match_results", JSON.stringify(results));
        }
    }
  };

  if (!isMounted) {
    return <div className="flex justify-center items-center h-full"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div></div>;
  }

  if (gameState === "userInfo") {
    return (
      <div className="flex justify-center items-center h-full">
        <Card className="w-full max-w-md shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline text-2xl">Identifícate para jugar</CardTitle>
            <CardDescription>Por favor, ingresa tu nombre y apellido.</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(startNewGame)} className="space-y-6">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nombre</FormLabel>
                    <FormControl><Input placeholder="Tu nombre" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="surname" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Apellido</FormLabel>
                    <FormControl><Input placeholder="Tu apellido" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <Button type="submit" className="w-full">Entrar al juego</Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (gameState === "playing") {
    return (
      <div className="space-y-6">
        <div className="text-center">
            <h1 className="text-3xl font-bold font-headline">Ronda {currentRound + 1} de {ROUNDS}</h1>
            <p className="text-muted-foreground">Puntaje actual: {score}</p>
        </div>
        <div className="grid md:grid-cols-2 gap-8 items-start">
          {/* Roles Column */}
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold text-center font-headline">Roles y Puestos</h2>
            {currentRoundRoles.map(role => {
              const placeholder = placeholderImages.find(p => p.id === role.imagePlaceholderId);
              return (
              <Card 
                key={role.id} 
                onClick={() => handleSelectRole(role.id)}
                className={`cursor-pointer transition-all ${selectedRole === role.id ? 'ring-2 ring-primary scale-105' : ''} ${selections[role.id] ? 'ring-2 ring-accent' : ''}`}
              >
                <CardContent className="p-4 flex gap-4 items-center">
                  {placeholder && <Image src={placeholder.imageUrl} alt={role.name} width={80} height={80} className="rounded-md" data-ai-hint={placeholder.imageHint} />}
                  <div>
                    <h3 className="font-bold">{role.name}</h3>
                    <p className="text-sm text-muted-foreground">{role.description}</p>
                  </div>
                </CardContent>
              </Card>
            )})}
          </div>
          {/* Contributions Column */}
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold text-center font-headline">Aportes a la Calidad</h2>
            {shuffledContributions.map(role => (
              <Card 
                key={role.id}
                onClick={() => handleSelectContribution(role.id)}
                className={`cursor-pointer transition-all h-full flex items-center ${Object.values(selections).includes(role.id) ? 'ring-2 ring-accent' : ''}`}
              >
                <CardContent className="p-4">
                  <p>{role.qualityContribution}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
        <div className="text-center">
          <Button onClick={checkAnswers} disabled={Object.keys(selections).length < ROLES_PER_ROUND} size="lg">
            Verificar Respuestas
          </Button>
        </div>
      </div>
    );
  }

  if (gameState === "round-over") {
    return (
      <Dialog open onOpenChange={() => {}}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-headline text-2xl">Resultados de la Ronda {currentRound + 1}</DialogTitle>
            <DialogDescription>¡Veamos cómo te fue!</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {currentRoundRoles.map(role => {
              const matchedContributionId = selections[role.id];
              const isCorrect = role.id === matchedContributionId;
              const contributionText = gameData.find(d => d.id === matchedContributionId)?.qualityContribution;
              
              return (
                <div key={role.id} className={`p-4 rounded-lg flex items-center gap-4 ${isCorrect ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'}`}>
                  {isCorrect ? <CheckCircle className="text-green-600 w-6 h-6 shrink-0"/> : <XCircle className="text-red-600 w-6 h-6 shrink-0"/>}
                  <div>
                    <p className="font-bold">{role.name}</p>
                    <p className="text-sm">{contributionText || "No seleccionado"}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button onClick={nextRound} size="lg">
              {currentRound < ROUNDS - 1 ? 'Siguiente Ronda' : 'Ver Resultado Final'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  if (gameState === "game-over") {
    const maxScore = ROUNDS * ROLES_PER_ROUND * 10;
    const performance = (score / maxScore) * 100;
    let feedback = "";
    if (performance === 100) feedback = "¡Excelente! Eres un experto en calidad.";
    else if (performance >= 70) feedback = "¡Muy bien! Tienes un gran conocimiento.";
    else if (performance >= 40) feedback = "¡Buen intento! Sigue aprendiendo.";
    else feedback = "Hay que repasar un poco más, ¡pero no te rindas!";

    return (
        <div className="flex justify-center items-center h-full">
            <Card className="w-full max-w-md text-center shadow-2xl p-6">
                <CardHeader>
                    <Trophy className="w-16 h-16 text-yellow-500 mx-auto animate-pulse" />
                    <CardTitle className="text-3xl font-bold font-headline mt-4">¡Juego Terminado!</CardTitle>
                    <CardDescription>{feedback}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="bg-primary/10 p-4 rounded-lg">
                        <p className="text-lg">Tu puntaje final es:</p>
                        <p className="text-5xl font-bold text-primary">{score} <span className="text-2xl text-muted-foreground">/ {maxScore}</span></p>
                    </div>
                    <Button onClick={() => setGameState('userInfo')} size="lg" className="w-full">
                        <PartyPopper className="mr-2 h-5 w-5"/>
                        Jugar de Nuevo
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
  }

  return null;
}
