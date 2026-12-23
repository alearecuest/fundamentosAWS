#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { StudyNotesClass3Stack } from '../lib/study-notes-class3-stack.js';

const app = new cdk.App();

new StudyNotesClass3Stack(app, 'StudyNotesClass3', {
  description: 'StudyNotes Clase 3 - Endpoint /health en AWS Lambda con Function URL',
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-east-2',
  },
});
