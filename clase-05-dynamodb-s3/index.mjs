// ROXS RUNNER · API del ranking en AWS Lambda (Node.js 24) + DynamoDB
// Para una API HTTP de API Gateway (formato de payload 2.0).
// Clase 5: persistencia en tabla DynamoDB (PK="RANKING", SK="{puntaje_6_digitos}#{fecha_iso}#{id_corto}").

import { randomBytes } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";

const TABLE_NAME = process.env.TABLE_NAME || "roxs-runner-ranking";
const PK_VALUE = "RANKING";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

// Arma la respuesta: código de estado + datos en formato JSON
const responder = (codigo, datos) => ({
  statusCode: codigo,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(datos),
});

// Cuenta ítems en la partición usando Query con Select="COUNT" y ConsistentRead=true
async function contarQuery(keyConditionExpression, expressionAttributeValues) {
  let total = 0;
  let exclusiveStartKey;

  do {
    const res = await ddb.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: keyConditionExpression,
      ExpressionAttributeValues: expressionAttributeValues,
      Select: "COUNT",
      ConsistentRead: true,
      ExclusiveStartKey: exclusiveStartKey,
    }));
    total += res.Count || 0;
    exclusiveStartKey = res.LastEvaluatedKey;
  } while (exclusiveStartKey);

  return total;
}

export const handler = async (event) => {
  console.log(JSON.stringify({ nivel: "INFO", ruta: event.routeKey }));

  switch (event.routeKey) {
    // Ver el top 10 ordenado de mayor a menor puntaje
    case "GET /ranking": {
      const res = await ddb.send(new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk",
        ExpressionAttributeValues: { ":pk": PK_VALUE },
        ScanIndexForward: false,
        Limit: 10,
        ProjectionExpression: "nombre, puntaje, fecha",
      }));

      const top = (res.Items || []).map(({ nombre, puntaje, fecha }) => ({
        nombre,
        puntaje,
        fecha,
      }));
      return responder(200, top);
    }

    // Subir un puntaje: { "nombre": "Ana", "puntaje": 512 }
    case "POST /ranking": {
      let datos;
      try {
        datos = JSON.parse(event.isBase64Encoded
          ? Buffer.from(event.body || "", "base64").toString()
          : event.body || "{}");
      } catch {
        return responder(400, { error: "El cuerpo debe ser JSON" });
      }
      if (!datos || typeof datos !== "object") {
        return responder(400, { error: "El cuerpo debe ser JSON" });
      }

      const nombre = String(datos.nombre || "").trim().slice(0, 20);
      const puntaje = Number(datos.puntaje);
      if (!nombre) return responder(400, { error: "Falta el nombre" });
      if (!Number.isInteger(puntaje) || puntaje < 0 || puntaje > 100000) {
        return responder(400, { error: "Puntaje inválido" });
      }

      const fecha = new Date().toISOString();
      const idCorto = randomBytes(4).toString("hex");
      const sk = `${String(puntaje).padStart(6, "0")}#${fecha}#${idCorto}`;

      await ddb.send(new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: PK_VALUE,
          SK: sk,
          nombre,
          puntaje,
          fecha,
        },
      }));

      // Lectura fuertemente consistente inmediatamente tras PutItem
      const [mayores, total] = await Promise.all([
        contarQuery("PK = :pk AND SK > :sk", { ":pk": PK_VALUE, ":sk": sk }),
        contarQuery("PK = :pk", { ":pk": PK_VALUE }),
      ]);

      return responder(201, { posicion: mayores + 1, total });
    }

    default:
      return responder(404, { error: "Ruta no encontrada" });
  }
};
