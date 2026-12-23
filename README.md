<<<<<<< HEAD
# fundamentosAWS
=======
# Fundamentos AWS — Bootcamp desde Cero (Código Facilito)

Repositorio de prácticas, infraestructura como código (IaC) y notas del bootcamp **AWS desde Cero** ejecutadas en la cuenta `048539284802`, región **`us-east-2` (Ohio)**, bajo el proyecto `bootcamp.aws` y etiquetado `proyecto=roxs-runner`.

## Arquitectura final (ROXS RUNNER + StudyNotes)

- **Frontend privado + CDN:** Amazon S3 (`roxs-runner-frontend-048539284802-us-east-2`, 4/4 `BlockPublicAccess`, `BucketOwnerEnforced`, `AES256`, `DenyInsecureTransport`) servido por Amazon CloudFront (`E16OMWYR3P0QHC`, `PriceClass_All`, OAC `sigv4`, `redirect-to-https`).
- **Autenticación:** Amazon Cognito User Pool (`us-east-2_NehWdwDll`, `ESSENTIALS`, Managed Login v2, Authorization Code + PKCE S256).
- **API serverless:** API Gateway HTTP API v2 (`aez4f4pp0b`) con `GET /ranking` público y `POST /ranking` protegido por autorizador JWT (`q3pbmj`), conectada a Lambda `roxs-runner-ranking` (`nodejs24.x`, `arm64`, 128 MB).
- **Persistencia:** Amazon DynamoDB (`roxs-runner-ranking`, `STANDARD`, `PROVISIONED` 5 RCU / 5 WCU, `PK="RANKING"`, `SK="{puntaje_6_digitos}#{fecha_iso}#{id_corto}"`, `ConsistentRead: true` en el `COUNT` de `POST /ranking`).
- **Observabilidad:** CloudWatch Logs (retención 7 días) y alarma `roxs-runner-ranking-errors` (`AWS/Lambda -> Errors >= 1` en 5 min).
- **Clase 3 (CDK):** stack `StudyNotesClass3` con Lambda `nodejs22.x` (`arm64`), Function URL y auditoría en CloudTrail.
- **Clase 7 (IA generativa):** pruebas locales de Amazon Bedrock (Converse API), Amazon Rekognition y agentes con Strands.

## Estructura del repositorio

- `clase-03-cdk-health/` — Stack CDK (`StudyNotesClass3`) y endpoint `/health`.
- `clase-05-dynamodb-s3/` — Handler con AWS SDK v3 (`index.mjs`) y plantilla CloudFormation del bucket privado (`frontend-bucket.yaml`).
- `clase-06-cloudfront-cognito/` — Plantilla evolucionada (`frontend-cloudfront.yaml`) y frontend (`juego/`, sanitizando `config.example.js` si se publica).
- `clase-07-bedrock-strands-notes/` — Notas y comandos de referencia de Bedrock, Rekognition y Strands.
- `docs/` — Documentación de preguntas, respuestas y bitácora.

## Repositorios upstream de referencia

- `roxsross/cf-bootcamp-aws-power` (rama `cf-class-4`)
- `camila-hinojosa-anez/clase7-describe-tu-foto`

## Higiene y costos

- Sin instancias EC2, NAT Gateways, balanceadores ni Elastic IPs activas al cierre.
- No versionar credenciales, tokens, `.env` ni historiales clonados de terceros.
>>>>>>> 0163baa (feat: add AWS bootcamp labs, IaC templates, and README)
