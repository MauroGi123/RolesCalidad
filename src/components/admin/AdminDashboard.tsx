"use client";

import { useState, useEffect, useMemo } from "react";
import type { GameResult } from "@/lib/types";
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
import {
  useFirestore,
  useCollection,
  useMemoFirebase,
  deleteDocumentNonBlocking,
} from "@/firebase";
import { collection, doc, writeBatch } from "firebase/firestore";

type SortKey = "name" | "surname" | "score" | "timestamp" | "time";
type SortDirection = "asc" | "desc";

export default function AdminDashboard() {
  const firestore = useFirestore();
  const gameResultsRef = useMemoFirebase(
    () => (firestore ? collection(firestore, "gameResults") : null),
    [firestore]
  );
  const { data: results, isLoading } = useCollection<GameResult>(gameResultsRef);

  const [sortConfig, setSortConfig] = useState<{
    key: SortKey;
    direction: SortDirection;
  } | null>(null);

  const sortedResults = useMemo(() => {
    if (!results) return [];
    
    const sortableResults = [...results];

    if (sortConfig !== null) {
      sortableResults.sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === "asc" ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === "asc" ? 1 : -1;
        }
        return 0;
      });
    } else {
        // Default sort by timestamp desc
        sortableResults.sort((a, b) => b.timestamp - a.timestamp);
    }
    return sortableResults;
  }, [results, sortConfig]);

  const requestSort = (key: SortKey) => {
    let direction: SortDirection = "asc";
    if (sortConfig && sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const handleDownload = () => {
    if (!sortedResults || sortedResults.length === 0) return;
    const dataToExport = sortedResults.map((r) => ({
      nombre: r.name,
      apellido: r.surname,
      calificacion: r.score,
      tiempo_segundos: r.time,
      fecha: new Date(r.timestamp).toLocaleDateString("es-ES"),
      hora: new Date(r.timestamp).toLocaleTimeString("es-ES"),
    }));
    downloadCsv(dataToExport, "resultados_qweek_calidad.csv");
  };

  const handleDeleteOne = (id: string) => {
    if (!firestore) return;
    const docRef = doc(firestore, "gameResults", id);
    deleteDocumentNonBlocking(docRef);
  };
  
  const handleDeleteAll = async () => {
    if (!firestore || !results || results.length === 0) return;
    const batch = writeBatch(firestore);
    results.forEach((result) => {
      const docRef = doc(firestore, "gameResults", result.id);
      batch.delete(docRef);
    });
    try {
      await batch.commit();
    } catch (error) {
      console.error("Error deleting all results: ", error);
    }
  };

  const getSortIcon = (key: SortKey) => {
    if (!sortConfig || sortConfig.key !== key) {
      return <ArrowUpDown className="ml-2 h-4 w-4 opacity-30" />;
    }
    return sortConfig.direction === "asc" ? "🔼" : "🔽";
  };

  if (isLoading) {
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
                    <Button variant="destructive" disabled={!results || results.length === 0}>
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

            <Button onClick={handleDownload} disabled={!results || results.length === 0}>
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
                  onClick={() => requestSort("name")}
                >
                  <div className="flex items-center">
                    Nombre {getSortIcon("name")}
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer"
                  onClick={() => requestSort("surname")}
                >
                  <div className="flex items-center">
                    Apellido {getSortIcon("surname")}
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer text-right"
                  onClick={() => requestSort("score")}
                >
                  <div className="flex items-center justify-end">
                    Calificación {getSortIcon("score")}
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer text-right"
                  onClick={() => requestSort("time")}
                >
                  <div className="flex items-center justify-end">
                    Tiempo (seg) {getSortIcon("time")}
                  </div>
                </TableHead>
                <TableHead
                  className="cursor-pointer text-right"
                  onClick={() => requestSort("timestamp")}
                >
                  <div className="flex items-center justify-end">
                    Fecha y Hora {getSortIcon("timestamp")}
                  </div>
                </TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedResults && sortedResults.length > 0 ? (
                sortedResults.map((result) => (
                  <TableRow key={result.id}>
                    <TableCell className="font-medium">{result.name}</TableCell>
                    <TableCell>{result.surname}</TableCell>
                    <TableCell className="text-right font-bold text-primary">
                      {result.score}
                    </TableCell>
                    <TableCell className="text-right">
                      {result.time}
                    </TableCell>
                    <TableCell className="text-right">
                      {new Date(result.timestamp).toLocaleString("es-ES")}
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
                                    Esta acción no se puede deshacer. Se eliminará el resultado de {result.name} {result.surname}.
                                </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteOne(result.id)}>Eliminar</AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">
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
