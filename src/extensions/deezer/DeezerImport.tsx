import {
  IonButtons,
  IonBackButton,
  IonContent,
  IonHeader,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { DeezerImportForm } from './DeezerImportForm';
import { DeezerImportResult } from './DeezerImportResult';
import { importSources } from './playlistRef';
import { useDeezerImport } from './useDeezerImport';
import './deezer.css';

/** "Import a playlist" — paste a public Deezer or Apple Music link to recreate it as a
 * Jellyfin playlist: the tracks already in the library are added, and the artists
 * that aren't can be requested via Lidarr. Only routed when the CadenceConfig
 * plugin advertises the import endpoint (see AppRoutes). */
export function DeezerImport() {
  const { importing, result, status, runImport, request } = useDeezerImport();
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/library" />
          </IonButtons>
          <IonTitle>Import a playlist</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <h1 className="cad-sr-only">Import a playlist</h1>
        <p className="cad-meta deezer-intro">
          Recreate a public {importSources()} playlist here. Tracks already in the library are added
          instantly; anything missing can be requested so it downloads into the library.
        </p>
        <DeezerImportForm importing={importing} onImport={runImport} />
        {result && <DeezerImportResult result={result} status={status} onRequest={request} />}
      </IonContent>
    </IonPage>
  );
}
