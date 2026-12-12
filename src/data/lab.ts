// Index matches the notebook chapter. Zero is the optional foundation.
export const lessons = [
  {
    name: 'Attention',
    title: 'Why did we need attention?',
    problem: 'A customer writes “Send the red case to Lima and the blue case to Oslo.” A minute later they ask where the red one is going. What had to survive that minute?',
    idea: 'Both cities matter. Keeping only the last city loses Lima. Keeping a list of cities loses which case goes where. What I need is a way to look up a destination using the colour.',
    example: 'Some early translation models squeezed a whole sentence into one fixed-size list of numbers. A recurrent network updated that summary one word at a time. It could learn associations, but every detail had to get through that same narrow passage. Longer sentences made that especially hard.',
    ask: 'If the two colours produce identical keys, can a better query tell these two records apart?',
    answer: 'No. Any query scores identical keys equally. The values can still differ, but this lookup always mixes them equally. The model needs some way to distinguish the positions, such as information about colour or order in the keys.',
    task: 'Change the destination of the blue case. Explain which part of the lookup has to change and which can stay the same.'
  },
  {
    name: 'Inference',
    title: 'What runs when I press send?',
    problem: 'A shop gets the same question about returns a hundred times. Does the model learn the policy a hundred times?',
    idea: 'Training adjusts numbers called weights using examples. Inference uses those numbers to make a prediction. I can put the policy in the prompt and change the answer without changing a single weight.',
    example: 'Say the prompt ends with “Returns are accepted within”. The model assigns a score to each possible next piece of text, called a token. The server picks one, appends it and repeats. Even if the reply is identical, a fresh request can repeat all that work.',
    ask: 'The shop changes its policy from 30 to 14 days. Where would you make the first change?',
    answer: 'Update the policy supplied to the model, invalidate stale answers and test both old and new questions. The question tests whether the model can use current information. Retraining is expensive and would still leave the next policy change to solve.',
    task: 'Write a sample request with a policy, a customer question and an expected answer. Change just the policy and predict what should change.'
  },
  {
    name: 'Workload',
    title: 'What does fast mean for this shop?',
    problem: 'A customer is watching the chat window. A manager wants yesterday’s tickets tagged by 8 am. Would I buy the same speed for both?',
    idea: 'A workload is the mix of requests I have to serve. I need their arrival times, input and output lengths, quality requirements and deadlines. Averages lose the busy periods.',
    example: 'For chat, imagine a target of 95 out of 100 replies starting within one second. For 36,000 tickets in ten hours, I need one completed ticket per second on average, plus room for retries. I can delay some tickets until chat quiets down.',
    ask: 'If the tagging window shrinks to two hours, what changes?',
    answer: '36,000 divided by 7,200 seconds gives five tickets a second. The model stayed the same. The required completion rate grew fivefold.',
    task: 'Make a small test set with short questions, long histories and cases that need a human. Define an unacceptable answer before testing speed.'
  },
  {
    name: 'Latency',
    title: 'Why does a fast reply feel slow?',
    problem: 'The first word appears after three seconds. The rest arrives almost instantly. A single average hides that silence.',
    idea: 'Time to first token measures the wait until the first piece arrives. Inter-token latency measures the gaps afterwards. Throughput counts how many tokens the whole service produces each second.',
    example: 'A reply has 51 tokens. If the first arrives after 1 second and each of the next 50 takes 40 milliseconds, the last arrives at 3 seconds. Halving those gaps saves a second but leaves the initial silence untouched.',
    ask: 'Would doubling the writing speed fix a missed first-token target?',
    answer: 'With everything else held fixed, no. Trace the journey before the first token. A request might spend most of that time waiting in a queue before the model starts.',
    task: 'Sort 100 first-token times. Under the nearest-rank convention the 95th is p95. Check the five slower requests for long prompts or queueing.'
  },
  {
    name: 'One request',
    title: 'How big is a two-word question?',
    problem: 'The customer asks “Which address?” The server sends the policy, the conversation and the question. Which length matters?',
    idea: 'A chat template lays out messages and role markers as text. A tokenizer splits that text into pieces and maps each to a number. The model sees that whole sequence.',
    example: 'Imagine a model with room for 4,096 tokens in total. The formatted prompt already takes 3,900. Reserving 300 more for the answer puts me 104 over budget. A server might reject the request before it ever reaches a GPU.',
    ask: 'If I remove 100 tokens from the history, does the whole reply fit?',
    answer: '3,800 plus 300 is 4,100. Still four over. Recount after formatting, then trim irrelevant history while keeping the order details needed to answer.',
    task: 'Compare two formatted prompts in the full chapter. Find the first token that changes when the customer message changes.'
  },
  {
    name: 'Prefill and decode',
    title: 'Why is reading faster than writing?',
    problem: 'I can hand the model every token in the question at once. Can I hand it every token in its answer?',
    idea: 'During prefill the prompt is known, so many positions can be processed together. The last position gives scores for the first reply token. During ordinary decoding each new choice determines the input to the next step.',
    example: 'A 500-token prompt and a 20-token reply can take one prompt pass and 19 more passes. Reverse the lengths and I now need 499 more passes. I have the same total token count and a very different job.',
    ask: 'Can two customers share a decoding step even though one answer depends on its own previous token?',
    answer: 'Yes. Each conversation has its own history. A batch processes the next position of several histories together, so the same model weights can serve several people in a pass.',
    task: 'Hold the reply length fixed and vary the prompt. Then reverse the experiment. Identify which change adds more sequential passes.'
  },
  {
    name: 'GPU limits',
    title: 'If the model fits, will it be fast?',
    problem: 'I have 24 GB of GPU memory. An eight-billion-weight model at two bytes per weight uses 16 GB. What did I leave out?',
    idea: 'Capacity tells me what fits. Bandwidth tells me how many bytes can move per second. Compute tells me how many arithmetic operations can run per second. Each can stop me for a different reason.',
    example: 'Suppose each step reads 16 GB of weights from memory at 800 GB per second. That alone takes 20 milliseconds. One stream could produce at most 50 tokens a second under those assumptions. Cache reads and other work can lower that ceiling.',
    ask: 'Would twice the arithmetic speed cut those 20 milliseconds in half?',
    answer: 'The same 16 GB still crosses the same memory interface. Faster arithmetic helps when arithmetic is the limiting step. Measure each phase separately.',
    task: 'Find a model size that barely fits. Leave space for temporary work and conversation history. How many requests could still share the device?'
  },
  {
    name: 'Serving software',
    title: 'Can the same GPU do less work?',
    problem: 'The model is fixed. One server handles twice as many chats as another. Where could the difference come from?',
    idea: 'A kernel is a function that runs on the GPU. An inference engine schedules requests and arranges those functions. Two engines can compute the same result while moving different amounts of data.',
    example: 'Suppose three operations each read a 10 MB array and write another 10 MB. That is 60 MB of traffic if every intermediate result goes back to main memory. Combining the operations in one kernel could reduce it to one read and one write, 20 MB.',
    ask: 'Have I proved the combined version runs three times faster?',
    answer: 'I only counted bytes. Arithmetic, launch overhead and how much temporary storage each worker needs can change the result. Time both versions and compare their outputs.',
    task: 'Compare the measured times below. In the full chapter, find another improvement that changes which requests run together.'
  },
  {
    name: 'Quantization',
    title: 'What do I lose by using fewer bits?',
    problem: 'The model fits by itself. Once customers arrive, memory fills up. Can I make room by storing less detail in each weight?',
    idea: 'Quantization maps many possible numbers to a smaller set of levels. A scale tells the engine how far apart those levels are. One unusually large weight can spread them so far apart that nearby small weights become identical.',
    example: 'Eight billion weights at 16 bits need 16 GB. At four bits the packed weights need 4 GB. I still need scales, working space and the conversation cache. The engine also needs efficient code for that format.',
    ask: 'If two different weights both round to zero, can a more precise calculation recover them later?',
    answer: 'No. Their difference is already gone. Try smaller groups with separate scales, then check whether the extra metadata is worth the improvement on real questions.',
    task: 'Compare the same support prompts before and after rounding. Check dates, refund amounts and whether the model still escalates the right cases.'
  },
  {
    name: 'Speculation',
    title: 'Can a smaller model save time?',
    problem: 'Many support replies begin the same way. What if a cheap model guessed several tokens ahead?',
    idea: 'A draft model proposes a continuation. The main model can check those known positions together. In a greedy decoder I keep matching tokens up to the first disagreement, take the main model’s correction and discard the guesses after it.',
    example: 'A normal step takes 20 milliseconds. Four draft guesses plus one check cost 50 milliseconds together. If that round produces four usable tokens, each costs 12.5 milliseconds. With only two usable tokens each costs 25.',
    ask: 'Why throw away later guesses when only the second token was wrong?',
    answer: 'The later guesses and their checks assumed that wrong token was in the history. After a correction the history has changed. Random sampling also needs a probability correction to preserve the target distribution.',
    task: 'Replay a predictable prompt and a less predictable one. Count committed tokens per check, then find the measured timing in the full chapter.'
  },
  {
    name: 'KV cache',
    title: 'What can I safely remember?',
    problem: 'The model just read the return policy. Why should it calculate the same keys and values again to write the next token?',
    idea: 'In causal attention each position can read only itself and earlier positions. Appending a token leaves old keys and values unchanged. Keeping them in memory lets the next query use them immediately.',
    example: 'With 100 positions, recomputing every allowed pair takes 1 + 2 + … + 100 = 5,050 scores per head. With 99 positions cached I need 100 scores for the newest query. At 1,000 positions I still need 1,000 scores for that query.',
    ask: 'Two chats have identical text except for the first word. Can I reuse every later cache entry?',
    answer: 'In general, no. Later representations can depend on that first word. Reuse requires a matching prefix and compatible model, settings and positions. Enforce tenant isolation before considering any sharing.',
    task: 'Write several tokens with the cache off and on. Explain why one fresh position still needs access to a growing history.'
  },
  {
    name: 'Multiple GPUs',
    title: 'What does a second GPU buy me?',
    problem: 'Sometimes the model is too large. Sometimes the queue is too long. Both problems can lead to a request for another GPU.',
    idea: 'A replica is an independent copy that can serve its own requests. Splitting a model lets several devices cooperate on one copy. That introduces communication every time one device needs another’s result.',
    example: 'If each copy needs two GPUs, 50 GPUs give me 25 copies before reserves. With four GPUs per copy I get 12 copies and two spare devices. Neither number tells me how fast one copy answers.',
    ask: 'Can two spare GPUs replace a failed four-GPU server?',
    answer: 'They cannot host a whole additional copy alone. Recovery depends on which devices remain usable, where they are connected and how quickly a replacement can load.',
    task: 'Trace one token through a layer split and a split inside each layer. Mark every point where a device must wait for data.'
  },
  {
    name: 'Other models',
    title: 'What changes when a ticket has a photo?',
    problem: 'A customer sends a photo of a damaged parcel. Our text-only load test says very little about this request.',
    idea: 'A vision encoder converts image regions to numbers that a compatible model can use. The extra positions can increase prompt work. Generating a picture is another job again. Many image generators refine a noisy image over repeated steps.',
    example: 'Suppose one image adds 576 positions. With two images and 800 text tokens the model sees 1,952 positions before the reply, ignoring extra separators. The visible text is still only 800 tokens.',
    ask: 'Should I quote tokens per second for a service that generates a whole image?',
    answer: 'For a customer waiting on a finished image, compare seconds and cost per accepted image at fixed resolution, quality and step count. For the support bot, measure time to first text with and without the upload.',
    task: 'Follow the rented L4 experiment from model loading to one finished image. Separate one-time startup from repeated work.'
  },
  {
    name: 'Scaling',
    title: 'Why is there a queue after I add GPUs?',
    problem: 'A sale starts at noon. Ten requests arrive each second. The running copies finish six. New copies take 90 seconds to load.',
    idea: 'The queue grows by four requests every second while the new copies start. By the time they are ready, 360 requests are already waiting. Autoscaling reacts to demand with a delay.',
    example: 'Suppose capacity rises to 12 requests a second. Ten go to new arrivals, leaving two per second to clear the backlog. Draining 360 takes another 180 seconds in this simplified steady-flow example.',
    ask: 'What happens if I scale to exactly ten requests a second?',
    answer: 'The queue stops growing but never drains while arrivals stay steady. For a scheduled sale I would start copies early and test how long they actually take to become ready.',
    task: 'Compare the two scheduling policies below. Then repeat the queue calculation with a 30-second startup. Keep arrival and service rates fixed.'
  },
  {
    name: 'Operating a fleet',
    title: 'Would I rent 50 GPUs?',
    problem: 'Before I commit to a fleet I want to know how much useful work one copy can do, what customers will pay for that work and how often they actually need it.',
    idea: 'Start with one fixed model and a representative mix of chats. Increase the arrival rate until either first-token wait or the gap between tokens misses the agreed target. Repeat the last passing rate. Count successful replies per second across the whole replica.',
    example: 'Imagine a shop needs ten replies a second at peak. Each independent replica sustains two. Five cover that idealized peak. If one has to be free to replace a failure, I need six. A quiet night still costs six rentals if I keep them running.',
    ask: 'If 50 GPUs fit the peak, do I know the business works?',
    answer: 'No. I need demand across the day, a price someone accepts, a quality check and a failure test. Shared infrastructure can also prevent linear scaling. Compare the delivered cost against an API on the same tickets.',
    task: 'Write a pilot proposal for one shop. Include the workload, quality rubric, latency targets, a spending limit and the result that would make you stop.'
  }
];

export const groups = [
  {title:'From attention to a reply', start:0,end:5},
  {title:'Making one GPU useful',start:5,end:11},
  {title:'Running a service',start:11,end:15}
];
export const labUrl=(index:number)=>index===0?'/lab/attention':'/lab/'+index;
