
"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { gameData } from "@/lib/game-data";
import type { Role } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { CheckCircle, XCircle, Trophy, PartyPopper } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth, useFirestore, useUser, initiateAnonymousSignIn, setDocumentNonBlocking, addDocumentNonBlocking, errorEmitter, FirestorePermissionError } from "@/firebase";
import { collection, query, where, getDocs, doc, serverTimestamp } from "firebase/firestore";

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
  
  const auth = useAuth();
  const firestore = useFirestore();
  const { user: firebaseUser, isUserLoading } = useUser();
  const [startTime, setStartTime] = useState<Date | null>(null);


  const form = useForm<UserInfo>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", surname: "" },
  });
  
  const svgRef = useRef<SVGSVGElement>(null);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const roleRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const contributionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    setIsMounted(true);
    if (auth && !firebaseUser && !isUserLoading) {
        initiateAnonymousSignIn(auth);
    }
    const handleResize = () => {
        setScore(s => s); 
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [auth, firebaseUser, isUserLoading]);

  const startNewGame = async (userData: UserInfo) => {
    if (!firestore || !firebaseUser) {
        return;
    }

    const playerIdentifier = `${userData.name.trim().toLowerCase()}-${userData.surname.trim().toLowerCase()}`;
    const usersRef = collection(firestore, "users");
    const q = query(usersRef, where("id", "==", playerIdentifier));
    
    getDocs(q).then(querySnapshot => {
        if (!querySnapshot.empty) {
            // Check if this user already played
            const userDoc = querySnapshot.docs[0];
            const gamesRef = collection(firestore, `users/${userDoc.id}/games`);
            getDocs(gamesRef).then(gamesSnapshot => {
                if (!gamesSnapshot.empty) {
                     errorEmitter.emit('permission-error', new FirestorePermissionError({
                        path: gamesRef.path,
                        operation: 'list',
                        requestResourceData: { message: "User has already played" }
                    }));
                    return;
                }
            }).catch(serverError => {
                const permissionError = new FirestorePermissionError({
                    path: gamesRef.path,
                    operation: 'list',
                });
                errorEmitter.emit('permission-error', permissionError);
            })
        } else {
            // New user, create the doc
            const userDocData = {
                id: playerIdentifier,
                firstName: userData.name,
                lastName: userData.surname,
            };
            setDocumentNonBlocking(doc(usersRef, firebaseUser.uid), userDocData, { merge: false });
        }
        
        setUser(userData);
        setGameRoles(shuffleArray(gameData).slice(0, TOTAL_ROLES_IN_GAME));
        setCurrentRound(0);
        setScore(0);
        setSelections({});
        setSelectedRole(null);
        setStartTime(new Date());
        setGameState("playing");

    }).catch(serverError => {
        const permissionError = new FirestorePermissionError({
            path: usersRef.path,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
    });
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
    if (selectedRole === roleId) {
      setSelectedRole(null);
    } else {
      setSelectedRole(roleId);
    }
  };

  const handleSelectContribution = (contributionId: string) => {
    if (!selectedRole) return;

    setSelections(prev => {
        const newSelections = {...prev};
        Object.keys(newSelections).forEach(key => {
            if (newSelections[key] === contributionId) {
                newSelections[key] = null;
            }
        });
        newSelections[selectedRole] = contributionId;
        return newSelections;
    });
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
  
  const getLineCoordinates = useCallback((roleId: string, contributionId: string) => {
    if (!gameAreaRef.current) return null;
    const gameAreaRect = gameAreaRef.current.getBoundingClientRect();
    const roleEl = roleRefs.current[roleId];
    const contributionEl = contributionRefs.current[contributionId];

    if (!roleEl || !contributionEl) return null;

    const roleRect = roleEl.getBoundingClientRect();
    const contributionRect = contributionEl.getBoundingClientRect();
    
    return {
        x1: roleRect.right - gameAreaRect.left,
        y1: roleRect.top + roleRect.height / 2 - gameAreaRect.top,
        x2: contributionRect.left - gameAreaRect.left,
        y2: contributionRect.top + contributionRect.height / 2 - gameAreaRect.top,
    };
  }, []);


  const nextRound = async () => {
    if (currentRound < ROUNDS - 1) {
      setCurrentRound(prev => prev + 1);
      setSelections({});
      setSelectedRole(null);
      setGameState("playing");
    } else {
        setGameState("game-over");
        if(user && firestore && firebaseUser && startTime) {
            const gamesRef = collection(firestore, `users/${firebaseUser.uid}/games`);
            const gameData = {
                userId: firebaseUser.uid,
                startTime: startTime.toISOString(),
                endTime: new Date().toISOString(),
                totalScore: score,
            };
            addDocumentNonBlocking(gamesRef, gameData);
        }
    }
  };

  if (!isMounted || isUserLoading || !firebaseUser) {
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
        <div ref={gameAreaRef} className="relative">
             <div className="grid md:grid-cols-2 gap-8 items-start">
                {/* Roles Column */}
                <div className="space-y-4">
                    <h2 className="text-2xl font-semibold text-center font-headline">Roles y Puestos</h2>
                    {currentRoundRoles.map((role) => (
                    <div key={role.id} ref={el => roleRefs.current[role.id] = el}>
                      <Card 
                        onClick={() => handleSelectRole(role.id)}
                        className={cn('cursor-pointer transition-all flex items-center justify-center min-h-[8rem]', {
                            'ring-2 ring-primary scale-105 shadow-lg': selectedRole === role.id,
                            'ring-2 ring-accent': selections[role.id],
                        })}
                      >
                        <CardContent className="p-4">
                          <h3 className="font-bold text-lg text-center">{role.name}</h3>
                        </CardContent>
                      </Card>
                    </div>
                    ))}
                </div>
                {/* Contributions Column */}
                <div className="space-y-4">
                    <h2 className="text-2xl font-semibold text-center font-headline">Aportes a la Calidad</h2>
                    {shuffledContributions.map((role) => (
                    <div key={role.id} ref={el => contributionRefs.current[role.id] = el}>
                      <Card 
                        onClick={() => handleSelectContribution(role.id)}
                        className={cn('cursor-pointer transition-all flex items-center min-h-[8rem]', {
                            'ring-2 ring-accent': Object.values(selections).includes(role.id),
                            'hover:bg-accent/50': selectedRole
                        })}
                      >
                        <CardContent className="p-4">
                          <p>{role.qualityContribution}</p>
                        </CardContent>
                      </Card>
                    </div>
                    ))}
                </div>
             </div>
             <svg ref={svgRef} className="absolute top-0 left-0 w-full h-full pointer-events-none">
                {Object.entries(selections).map(([roleId, contributionId]) => {
                    if (!contributionId) return null;
                    const coords = getLineCoordinates(roleId, contributionId);
                    if (!coords) return null;
                    return <line key={`${roleId}-${contributionId}`} {...coords} strokeWidth="3" className="stroke-accent" />;
                })}
            </svg>
        </div>
        <div className="text-center">
          <Button onClick={checkAnswers} disabled={Object.values(selections).filter(v => v !== null).length < ROLES_PER_ROUND} size="lg">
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
                    {!isCorrect && matchedContributionId && (
                       <p className="text-xs text-green-700 dark:text-green-400 mt-1">Correcto: {gameData.find(d => d.id === role.id)?.qualityContribution}</p>
                    )}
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
                    <Button onClick={() => {
                        form.reset();
                        setGameState('userInfo');
                    }} size="lg" className="w-full">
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

    