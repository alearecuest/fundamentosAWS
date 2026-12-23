import * as path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';

export class StudyNotesClass3Stack extends cdk.Stack {
  public readonly healthFunctionUrl: string;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // LogGroup explícito con retención de 1 semana y RemovalPolicy.DESTROY
    // para que `cdk destroy` elimine por completo el grupo de logs sin dejar residuos.
    const healthLogGroup = new logs.LogGroup(this, 'HealthLogGroup', {
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Rol de ejecución mínimo: solo permite escribir logs en su propio LogGroup
    // (sin AWSLambdaBasicExecutionRole con Resource "*").
    const healthRole = new iam.Role(this, 'HealthExecutionRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      description: 'Least-privilege execution role for StudyNotes Class 3 /health Lambda',
    });
    healthLogGroup.grantWrite(healthRole);

    const healthFunction = new lambda.Function(this, 'HealthFunction', {
      description: 'StudyNotes Class 3 HTTP /health endpoint',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      handler: 'health.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '..', 'lambda')),
      memorySize: 128,
      timeout: cdk.Duration.seconds(5),
      role: healthRole,
      logGroup: healthLogGroup,
    });

    // Function URL pública a propósito (authType NONE) por ser únicamente /health.
    const fnUrl = healthFunction.addFunctionUrl({
      authType: lambda.FunctionUrlAuthType.NONE,
    });

    // AWS exige tanto lambda:InvokeFunctionUrl como lambda:InvokeFunction
    // (con InvokedViaFunctionUrl: true) para Function URLs públicas con AuthType NONE.
    const invokeViaUrlPermission = new lambda.CfnPermission(
      this,
      'HealthFunctionInvokeViaUrlPermission',
      {
        action: 'lambda:InvokeFunction',
        functionName: healthFunction.functionArn,
        principal: '*',
      },
    );
    invokeViaUrlPermission.addPropertyOverride('InvokedViaFunctionUrl', true);

    this.healthFunctionUrl = fnUrl.url;

    new cdk.CfnOutput(this, 'FunctionUrl', {
      description: 'Base URL de la Lambda Function URL',
      value: fnUrl.url,
    });

    new cdk.CfnOutput(this, 'HealthEndpointUrl', {
      description: 'URL completa del endpoint GET /health',
      value: `${fnUrl.url}health`,
    });

    new cdk.CfnOutput(this, 'FunctionName', {
      description: 'Nombre de la función Lambda',
      value: healthFunction.functionName,
    });

    new cdk.CfnOutput(this, 'LogGroupName', {
      description: 'Nombre del CloudWatch Log Group',
      value: healthLogGroup.logGroupName,
    });
  }
}
