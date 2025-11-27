
"use client";

import { useState, useEffect } from "react";
import type { Game, User } from "@/lib/types";
import { downloadCsv } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Download, ArrowUpDown, Trash2, ShieldX } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useFirestore } from "@/firebase";
import { collection, getDocs, writeBatch, doc, deleteDoc, getDocsFromCache } from "firebase/firestore";
import { errorEmitter, FirestorePermissionError } from "@/firebase";

type GameResult = Game & { userName: string, userSurname: string, userId: string, gameId: string };

type SortKey = "userName" | "userSurname" | "totalScore" | "endTime";
type SortDirection = "asc" | "desc";

export default function AdminDashboard() {
  const [results, setResults] = useState<GameResult[]>([]);
  const [sortConfig, setSortConfig] = useState<{
    key: SortKey;
    direction: SortDirection;
  } | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const firestore = useFirestore();

  useEffect(() => {
    setIsMounted(true);
    if(firestore){
      loadResults();
    }
  }, [firestore]);

  const loadResults = async () => {
    if (!firestore) return;
    
    const usersCollection = collection(firestore, "users");
    getDocs(usersCollection).then(usersSnapshot => {
        const allResults: GameResult[] = [];
        const promises = usersSnapshot.docs.map(async (userDoc) => {
            const user = userDoc.data() as User;
            const gamesCollection = collection(firestore, `users/${userDoc.id}/games`);
            const gamesSnapshot = await getDocs(gamesCollection);
            gamesSnapshot.forEach((gameDoc) => {
                const game = gameDoc.data() as Game;
                allResults.push({
                    ...game,
                    userId: userDoc.id,
                    gameId: gameDoc.id,
                    userName: user.firstName,
                    userSurname: user.lastName,
                });
            });
        });

        Promise.all(promises).then(() => {
            setResults(allResults);
        });

    }).catch(serverError => {
        const permissionError = new FirestorePermissionError({
            path: usersCollection.path,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
    });
  };

  const sortedResults = [...results].sort((a, b) => {
    if (!sortConfig) {
      // Default sort by timestamp desc
      return new Date(b.endTime).getTime() - new Date(a.endTime).getTime();
    }
    const key = sortConfig.key;
    let aValue: string | number, bValue: string | number;

    if (key === 'endTime') {
        aValue = new Date(a.endTime).getTime();
        bValue = new Date(b.endTime).getTime();
    } else {
        aValue = a[key];
        bValue = b[key];
    }
    
    if (aValue < bValue) {
      return sortConfig.direction === "asc" ? -1 : 1;
    }
    if (aValue > bValue) {
      return sortConfig.direction === "asc" ? 1 : -1;
    }
    return 0;
  });

  const requestSort = (key: SortKey) => {
    let direction: SortDirection = "asc";
    if (sortConfig && sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const handleDownload = () => {
    if (results.length === 0) return;
    const dataToExport = sortedResults.map((r) => ({
      nombre: r.userName,
      apellido: r.userSurname,
      calificacion: r.totalScore,
      fecha: new Date(r.endTime).toLocaleDateString("es-ES"),
      hora: new Date(r.endTime).toLocaleTimeString("es-ES"),
    }));
    downloadCsv(dataToExport, "resultados_qweek_calidad.csv");
  };

  const handleDeleteOne = async (userId: string, gameId: string) => {
    if (!firestore) return;
    const docRef = doc(firestore, `users/${userId}/games/${gameId}`);
    deleteDoc(docRef)
        .then(() => {
            setResults(prev => prev.filter(r => !(r.userId === userId && r.gameId === gameId)));
        })
        .catch(serverError => {
            const permissionError = new FirestorePermissionError({
                path: docRef.path,
                operation: 'delete',
            });
            errorEmitter.emit('permission-error', permissionError);
        });
  };
  
  const handleDeleteAll = async () => {
    if (!firestore) return;
    const usersSnapshot = await getDocs(collection(firestore, "users"));
    const batch = writeBatch(firestore);

    for (const userDoc of usersSnapshot.docs) {
        const gamesSnapshot = await getDocs(collection(firestore, `users/${userDoc.id}/games`));
        gamesSnapshot.forEach(gameDoc => {
            batch.delete(gameDoc.ref);
        });
        batch.delete(userDoc.ref); 
    }

    batch.commit()
        .then(() => {
            setResults([]);
        })
        .catch(serverError => {
            const permissionError = new FirestorePermissionError({
                path: "/users and /games",
                operation: 'delete',
            });
            errorEmitter.emit('permission-error', permissionError);
        });
  };

  const getSortIcon = (key: SortKey) => {
    if (!sortConfig || sortConfig.key !== key) {
      return <ArrowUpDown className="ml-2 h-4 w-4 opacity-30" />;
    }
    return sortConfig.direction === "asc" ? "🔼" : "🔽";
  };

  if (!isMounted || !firestore) {
    return (
      <div className="flex justify-center items-center h-full">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-2xl font-headline">
            Panel de Administración
          </CardTitle>
          <CardDescription>Resultados de los participantes.</CardDescription>
        </div>
        <div className="flex gap-2">
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button variant="destructive" disabled={results.length === 0}>
                        <ShieldX className="mr-2 h-4 w-4" />
                        Borrar Todo
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                    <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Esta acción no se puede deshacer. Se eliminarán permanentemente todos los resultados y el registro de jugadores.
                    </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteAll}>Continuar</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <Button onClick={handleDownload} disabled={results.length === 0}>
                <Download className="mr-2 h-4 w-4" />
                Descargar Excel (CSV)
            </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead
                  className="cursor-pointer"
                  onClick={() => requestSort("userName")}
                >
                  <div className="flex items-center">
                    Nombre {getSortIcon("userName")}
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer"
                  onClick={() => requestSort("userSurname")}
                >
                  <div className="flex items-center">
                    Apellido {getSortIcon("userSurname")}
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer text-right"
                  onClick={() => requestSort("totalScore")}
                >
                  <div className="flex items-center justify-end">
                    Calificación {getSortIcon("totalScore")}
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer text-right"
                  onClick={() => requestSort("endTime")}
                >
                  <div className="flex items-center justify-end">
                    Fecha y Hora {getSortIcon("endTime")}
                  </div>
                </TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedResults.length > 0 ? (
                sortedResults.map((result) => (
                  <TableRow key={result.gameId}>
                    <TableCell className="font-medium">{result.userName}</TableCell>
                    <TableCell>{result.userSurname}</TableCell>
                    <TableCell className="text-right font-bold text-primary">
                      {result.totalScore}
                    </TableCell>
                    <TableCell className="text-right">
                      {new Date(result.endTime).toLocaleString("es-ES")}
                    </TableCell>
                    <TableCell className="text-right">
                       <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon">
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                <AlertDialogTitle>¿Eliminar participación?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Esta acción no se puede deshacer. Se eliminará el resultado de {result.userName} {result.userSurname}.
                                </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteOne(result.userId, result.gameId)}>Eliminar</AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    No hay resultados para mostrar.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

    