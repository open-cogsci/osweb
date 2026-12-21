import ItemStack from '../../osweb/classes/item_stack'
import ItemStore from '../../osweb/classes/item_store'
import Syntax from '../../osweb/classes/syntax'
import VarStore from '../../osweb/classes/var_store'

function runSequence (items) {
  const runner = {
    _debugger: {
      addError: message => { throw new Error(message) },
      addMessage: () => {}
    },
    _events: { _currentItem: null }
  }
  const workspace = { _eval: condition => condition === 'true' }
  const experiment = {
    _runner: runner,
    _javascriptWorkspace: workspace,
    clock: { time: () => 0 },
    _prepare_complete: () => {},
    reset_feedback: jest.fn(),
    run: jest.fn(),
    type: 'experiment'
  }
  runner._experiment = experiment
  runner._syntax = experiment.syntax = new Syntax(runner)
  runner._itemStack = new ItemStack(runner)
  runner._itemStore = experiment.items = new ItemStore(runner)
  experiment.vars = new VarStore(experiment)
  experiment.vars.set('batch', 'none')
  const batches = []
  experiment._log = { write_vars: () => batches.push(experiment.vars.get('batch')) }

  const store = runner._itemStore
  store.newItem('logger', 'record', null)
  store.newItem('repeat_cycle', 'repeat', null).vars.set('condition', 'false')
  store.newItem('reset_feedback', 'reset', null)
  const loop = store.newItem('loop', 'cycles', null)
  loop.vars.set('item', 'cycle_template')
  loop.vars.set('order', 'sequential')
  loop.orig_matrix = [{ batch: 'first' }, { batch: 'second' }]
  function addSequence (name, names) {
    const sequence = store.newItem('sequence', name, null)
    sequence.vars.set('flush_keyboard', 'no')
    sequence.items = names.map(item => ({ item, cond: 'true' }))
  }
  addSequence('cycle_template', ['record'])
  addSequence('nested', ['record', 'reset'])
  addSequence('root', items)
  store.prepare('root', experiment)
  return { batches, reset: experiment.reset_feedback, finished: experiment.run }
}

describe('linked sequence items', () => {
  it.each([
    ['logger', ['record', 'record'], ['none', 'none'], 0],
    ['repeat cycle', ['repeat', 'repeat'], [], 0],
    ['reset feedback', ['reset', 'reset'], [], 2],
    ['nested sequence', ['nested', 'nested'], ['none', 'none'], 2],
    ['loop', ['cycles', 'cycles'], ['first', 'second', 'first', 'second'], 0],
    ['interleaved children', ['nested', 'cycles', 'nested'], ['none', 'first', 'second', 'second'], 2]
  ])('runs each occurrence of a linked %s', (_type, items, expectedBatches, expectedResets) => {
    const { batches, reset, finished } = runSequence(items)
    expect(finished).toHaveBeenCalledTimes(1)
    expect(batches).toEqual(expectedBatches)
    expect(reset).toHaveBeenCalledTimes(expectedResets)
  })
})
