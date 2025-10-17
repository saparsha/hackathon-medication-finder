import { Kafka, Producer, Consumer, logLevel } from "@redpanda-data/kafkajs";
import { captureSentryException, initSentryBreadcrumb } from "./sentry";

const USE_IN_MEMORY_BUS = process.env.USE_IN_MEMORY_BUS !== "false";
const RP_BROKER = process.env.RP_BROKER || "localhost:19092";

export type Handler<T = unknown> = (payload: T) => void | Promise<void>;

interface MemoryBus {
  topics: Map<string, Set<Handler>>;
}

declare global {
  // eslint-disable-next-line no-var
  var __medifly_memory_bus__: MemoryBus | undefined;
}

function getMemoryBus(): MemoryBus {
  if (!global.__medifly_memory_bus__) {
    global.__medifly_memory_bus__ = { topics: new Map() };
  }
  return global.__medifly_memory_bus__;
}

let kafkaProducer: Producer | null = null;
let kafkaConsumer: Consumer | null = null;

async function ensureKafkaProducer() {
  if (kafkaProducer) return kafkaProducer;
  const kafka = new Kafka({
    brokers: [RP_BROKER],
    logLevel: logLevel.NOTHING,
  });
  kafkaProducer = kafka.producer();
  await kafkaProducer.connect();
  initSentryBreadcrumb("redpanda", "Kafka producer connected", { broker: RP_BROKER });
  return kafkaProducer;
}

async function ensureKafkaConsumer(groupId: string) {
  if (kafkaConsumer) return kafkaConsumer;
  const kafka = new Kafka({
    brokers: [RP_BROKER],
    logLevel: logLevel.NOTHING,
  });
  kafkaConsumer = kafka.consumer({ groupId });
  await kafkaConsumer.connect();
  initSentryBreadcrumb("redpanda", "Kafka consumer connected", { broker: RP_BROKER, groupId });
  return kafkaConsumer;
}

export async function pub<T>(topic: string, payload: T) {
  if (USE_IN_MEMORY_BUS) {
    const bus = getMemoryBus();
    const handlers = bus.topics.get(topic);
    if (!handlers) return;
    handlers.forEach((handler) => {
      Promise.resolve(handler(payload)).catch((err) => {
        console.error(`[memory-bus] handler error for topic ${topic}`, err);
        captureSentryException(err, { topic, mode: "memory" });
      });
    });
    return;
  }

  try {
    const producer = await ensureKafkaProducer();
    initSentryBreadcrumb("redpanda", "Publish message", { topic });
    await producer.send({
      topic,
      messages: [{ value: JSON.stringify(payload) }],
    });
  } catch (err) {
    captureSentryException(err, { topic, mode: "kafka" });
    throw err;
  }
}

export async function sub<T>(topic: string, handler: Handler<T>) {
  if (USE_IN_MEMORY_BUS) {
    const bus = getMemoryBus();
    const handlers = bus.topics.get(topic) ?? new Set<Handler>();
    handlers.add(handler);
    bus.topics.set(topic, handlers);
    return () => {
      handlers.delete(handler);
      if (!handlers.size) {
        bus.topics.delete(topic);
      }
    };
  }

  const groupId = `medifly-${topic}`;
  const consumer = await ensureKafkaConsumer(groupId);
  await consumer.subscribe({ topic });
  initSentryBreadcrumb("redpanda", "Subscribed to topic", { topic, groupId });
  await consumer.run({
    eachMessage: async ({ message }) => {
      if (!message.value) return;
      try {
        const parsed = JSON.parse(message.value.toString()) as T;
        await handler(parsed);
      } catch (err) {
        console.error(`[kafka-bus] failed to process message for ${topic}`, err);
        captureSentryException(err, { topic, mode: "kafka" });
      }
    },
  });

  return async () => {
    await kafkaConsumer?.disconnect();
    kafkaConsumer = null;
  };
}
